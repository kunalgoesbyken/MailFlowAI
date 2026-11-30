import { getMailProvider } from '@/features/flow/mail-service';
import { useAppStore } from '@/store';
import { classifyEmails } from './api';
import { TRIAGE_LIMITS, type TriageCategory } from './categories';
import { repliedThreadIds, splitByStructure } from './classify';
import { createLabelService } from './label-service';
import type { RunnerDeps } from './runner';
import { selectCandidates, toTriageInput } from './selectors';
import { useTriageStore } from './store';

export const labelService = createLabelService(getMailProvider, (index) => useTriageStore.getState().setLabelIndex(index));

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
    const { inbox, sent } = useAppStore.getState().emails;
    const candidates = selectCandidates(inbox, labelIndex, attempted);
    const { ruled, needsAi } = splitByStructure(candidates, repliedThreadIds(sent));
    return {
      ruled: ruled.slice(0, TRIAGE_LIMITS.maxRuledPerStep),
      batch: needsAi.slice(0, size).map(toTriageInput),
      remaining: candidates.length,
    };
  },
  classify: classifyEmails,
  assign: assignCategory,
  markAttempted: (ids) => useTriageStore.getState().markAttempted(ids),
  report: (progress) => useTriageStore.getState().setProgress(progress),
});
