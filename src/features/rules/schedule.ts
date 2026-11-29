import type { DraftVoice } from './draft';
import { emptySummary, execute } from './runner';
import { useRulesStore, type RunSummary } from './store';

const LOCK_NAME = 'mailflow-automations';

const withLock = async (task: () => Promise<RunSummary>, wait: boolean): Promise<RunSummary> => {
  if (typeof navigator === 'undefined' || !navigator.locks) return task();
  const result = await navigator.locks.request(LOCK_NAME, { ifAvailable: !wait }, (lock) => (lock ? task() : null));
  return result ?? emptySummary();
};

let queue: Promise<unknown> = Promise.resolve();
let pendingScheduled: Promise<RunSummary> | null = null;

const report = async (task: () => Promise<RunSummary>): Promise<RunSummary> => {
  const store = useRulesStore.getState();
  store.setRunning(true);
  try {
    const summary = await task();
    store.setLastRun(summary);
    await store.refreshHistory();
    return summary;
  } finally {
    store.setRunning(false);
  }
};

const enqueue = (task: () => Promise<RunSummary>): Promise<RunSummary> => {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
};

export const runAutomations = (voice: DraftVoice): Promise<RunSummary> => {
  pendingScheduled ??= enqueue(() => {
    pendingScheduled = null;
    return report(() => withLock(() => execute({ voice, allowDrafts: false }), false));
  });
  return pendingScheduled;
};

export const runAutomationsNow = (voice: DraftVoice): Promise<RunSummary> =>
  enqueue(() => report(() => withLock(() => execute({ voice, allowDrafts: true }), true)));

export const applyRuleNow = (ruleId: string, voice: DraftVoice): Promise<RunSummary> =>
  enqueue(() => report(() => withLock(() => execute({ voice, onlyRuleId: ruleId, allowDrafts: true }), true)));

