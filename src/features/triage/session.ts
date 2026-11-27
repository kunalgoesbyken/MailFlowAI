import { getValidAccessToken } from '@/services/auth';
import { createLabelMethods } from '@/services/gmail/labels';
import { useAppStore } from '@/store';
import { classifyEmails } from './api';
import type { TriageCategory } from './categories';
import { createLabelService } from './label-service';
import { sleep, type RunnerDeps } from './runner';
import { selectCandidates, toTriageInput } from './selectors';
import { useTriageStore } from './store';

export const labelService = createLabelService(
  async () => {
    const token = await getValidAccessToken();
    return createLabelMethods(() => token);
  },
  (index) => useTriageStore.getState().setLabelIndex(index)
);

export const assignCategory = async (ids: string[], category: TriageCategory): Promise<void> => {
  const { added, removed } = await labelService.assign(ids, category);
  const stale = new Set(removed);
  const { emails, updateEmail } = useAppStore.getState();

  for (const id of ids) {
    const email = emails.inbox.find((candidate) => candidate.id === id);
    if (!email) continue;
    updateEmail(id, { labels: [...email.labels.filter((label) => !stale.has(label) && label !== added), added] });
  }
};

export const createRunnerDeps = (): RunnerDeps => ({
  loadLabels: async () => {
    await labelService.load();
  },
  nextBatch: (size) => {
    const { labelIndex, attempted } = useTriageStore.getState();
    const candidates = selectCandidates(useAppStore.getState().emails.inbox, labelIndex, attempted);
    return { batch: candidates.slice(0, size).map(toTriageInput), remaining: candidates.length };
  },
  classify: classifyEmails,
  assign: assignCategory,
  markAttempted: (ids) => useTriageStore.getState().markAttempted(ids),
  report: (progress) => useTriageStore.getState().setProgress(progress),
  sleep,
});
