import {
  isTriageCategory,
  type TriageCategory,
  type TriageEmailInput,
  type TriageResult,
} from './categories';
import type { TriageProgress } from './store';

export type RunnerConfig = {
  batchSize: number;
  intervalMs: number;
  baseBackoffMs: number;
  maxBackoffMs: number;
  maxFailures: number;
};

export const DEFAULT_RUNNER_CONFIG: RunnerConfig = {
  batchSize: 15,
  intervalMs: 4000,
  baseBackoffMs: 5000,
  maxBackoffMs: 60_000,
  maxFailures: 5,
};

export type RunnerDeps = {
  loadLabels: () => Promise<void>;
  nextBatch: (size: number) => { batch: TriageEmailInput[]; remaining: number };
  classify: (batch: TriageEmailInput[]) => Promise<TriageResult[]>;
  assign: (ids: string[], category: TriageCategory) => Promise<void>;
  markAttempted: (ids: string[]) => void;
  report: (progress: Partial<TriageProgress>) => void;
  sleep: (ms: number, signal: AbortSignal) => Promise<void>;
};

export const sleep = (ms: number, signal: AbortSignal): Promise<void> =>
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
    if (!isTriageCategory(category)) continue;
    groups.set(category, [...(groups.get(category) ?? []), id]);
  }
  return groups;
};

export const backoffDelay = (failures: number, config: RunnerConfig): number =>
  Math.min(config.maxBackoffMs, config.baseBackoffMs * 2 ** (failures - 1));

export const runTriage = async (
  deps: RunnerDeps,
  signal: AbortSignal,
  config: RunnerConfig = DEFAULT_RUNNER_CONFIG
): Promise<void> => {
  let done = 0;
  let failures = 0;
  deps.report({ status: 'running', done, total: 0, message: null });

  while (!signal.aborted) {
    try {
      await deps.loadLabels();
      if (signal.aborted) return;
      const { batch, remaining } = deps.nextBatch(config.batchSize);
      if (batch.length === 0) break;
      deps.report({ status: 'running', total: done + remaining, message: null });

      const results = await deps.classify(batch);
      if (signal.aborted) return;

      for (const [category, ids] of groupByCategory(results)) {
        await deps.assign(ids, category);
      }
      deps.markAttempted(batch.map((email) => email.id));
      done += batch.length;
      failures = 0;
      deps.report({ done });
      await deps.sleep(config.intervalMs, signal);
    } catch (error) {
      if (signal.aborted) return;
      failures += 1;
      if (failures >= config.maxFailures) {
        deps.report({
          status: 'error',
          message: error instanceof Error ? error.message : 'Triage failed',
        });
        return;
      }
      deps.report({ status: 'backoff', message: 'Waiting before retrying' });
      await deps.sleep(backoffDelay(failures, config), signal);
      if (signal.aborted) return;
      deps.report({ status: 'running', message: null });
    }
  }

  if (!signal.aborted) deps.report({ status: 'idle', message: null });
};
