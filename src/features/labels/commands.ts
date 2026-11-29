import { toast } from 'sonner';
import type { Command } from '@/features/flow/commands';
import { getActionTargets } from '@/features/flow/selection';
import { filterByLabel } from '@/features/search/run';
import { showUndoToast } from '@/features/bulk/undo';
import { addLabel } from './actions';
import { isEditableLabel, isFolderLabel, useLabelsStore, type MailLabel } from './store';

const loadLabels = async (): Promise<MailLabel[]> => {
  await useLabelsStore.getState().load();
  const { labels, status } = useLabelsStore.getState();
  if (status === 'error') throw new Error('Could not load your labels');
  return labels;
};

const noLabels = (): void => {
  toast.info('You have no labels yet');
};

export const goToLabelCommands = async (): Promise<Command[] | void> => {
  const labels = (await loadLabels()).filter((label) => !isFolderLabel(label));
  if (labels.length === 0) return noLabels();
  return labels.map((label) => ({
    id: `go-label:${label.id}`,
    title: label.name,
    group: 'Labels',
    run: () => filterByLabel(label.id, label.name),
  }));
};

export const applyLabelCommands = async (): Promise<Command[] | void> => {
  const targets = getActionTargets();
  if (targets.length === 0) return;
  const labels = (await loadLabels()).filter(isEditableLabel);
  if (labels.length === 0) return noLabels();
  return labels.map((label) => ({
    id: `apply-label:${label.id}`,
    title: label.name,
    group: 'Apply label',
    run: async () => {
      showUndoToast(`Labelled ${label.name}`, await addLabel(targets, label.id));
    },
  }));
};
