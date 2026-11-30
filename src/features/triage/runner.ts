import { describeAiError } from '@/lib/ai-error-message';
import { createAiRun, isAiAtCapacity, isAiBusy, isCreditsExhausted, type AiRun } from '@/lib/ai-client';
import { messageOf } from '@/lib/error-message';
import { resolveBackend } from '@/features/local-ai/backend';
import { isSetupError } from '@/features/local-ai/errors';
import { TRIAGE_LIMITS, type TriageCategory, type TriageEmailInput } from './categories';
import type { TriageResult } from './schemas';
import type { TriageProgress } from './store';

const BUSY_RETRY_MESSAGE = 'AI is busy, waiting to retry';

const RUN_PACE = {
  intervalMs: 4000,
  baseBackoffMs: 5000,
  maxBackoffMs: 60_000,
  maxFailures: 5,
} as const;

export type RunnerDeps = {
  loadLabels: () => Promise<void>;
  nextBatch: (size: number) => { ruled: TriageResult[]; batch: TriageEmailInput[]; remaining: number };
  classify: (batch: TriageEmailInput[], run: AiRun, signal: AbortSignal) => Promise<TriageResult[]>;
  assign: (ids: string[], category: TriageCategory) => Promise<void>;
  markAttempted: (ids: string[]) => void;
  report: (progress: Partial<TriageProgress>) => void;
};

const sleep = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
  });

const groupByCategory = (results: TriageResult[]): Map<TriageCategory, string[]> => {
  const groups = new Map<TriageCategory, string[]>();
  for (const { id, category } of results) {
    groups.set(category, [...(groups.get(category) ?? []), id]);
  }
  return groups;
};

const assignAll = async (deps: RunnerDeps, results: TriageResult[]): Promise<void> => {
  for (const [category, ids] of groupByCategory(results)) {
    await deps.assign(ids, category);
  }
};

const paceMs = (): number => (resolveBackend() === 'local' ? 0 : RUN_PACE.intervalMs);

const backoffDelay = (failures: number): number =>
  Math.min(RUN_PACE.maxBackoffMs, RUN_PACE.baseBackoffMs * 2 ** (failures - 1));

export const runTriage = async (deps: RunnerDeps, signal: AbortSignal): Promise<void> => {
  const run = createAiRun();
  let done = 0;
  let failures = 0;
  deps.report({ status: 'running', done, total: 0, message: null });

  while (!signal.aborted) {
    try {
      await deps.loadLabels();
      if (signal.aborted) return;
      const { ruled, batch, remaining } = deps.nextBatch(TRIAGE_LIMITS.maxBatch);
      if (ruled.length === 0 && batch.length === 0) break;
      deps.report({ status: 'running', total: done + remaining, message: null });

      if (ruled.length > 0) {
        await assignAll(deps, ruled);
        deps.markAttempted(ruled.map((result) => result.id));
        done += ruled.length;
        deps.report({ done });
      }
      if (batch.length === 0) continue;

      const results = await deps.classify(batch, run, signal);
      if (signal.aborted) return;

      await assignAll(deps, results);
      deps.markAttempted(batch.map((email) => email.id));
      done += batch.length;
      failures = 0;
      deps.report({ done });
      await sleep(paceMs(), signal);
    } catch (error) {
      if (signal.aborted) return;
      if (isSetupError(error)) {
        deps.report({ status: 'paused', message: error.message });
        return;
      }
      if (isCreditsExhausted(error) || isAiAtCapacity(error)) {
        deps.report({ status: 'paused', message: describeAiError(error) });
        return;
      }
      failures += 1;
      if (failures >= RUN_PACE.maxFailures) {
        deps.report({
          status: 'error',
          message: messageOf(error, 'Triage failed'),
        });
        return;
      }
      deps.report({ status: 'backoff', message: isAiBusy(error) ? BUSY_RETRY_MESSAGE : 'Waiting before retrying' });
      await sleep(backoffDelay(failures), signal);
      if (signal.aborted) return;
      deps.report({ status: 'running', message: null });
    }
  }

  if (!signal.aborted) deps.report({ status: 'idle', message: null });
};
