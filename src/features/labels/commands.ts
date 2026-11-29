import { toast } from 'sonner';
import type { Command } from '@/features/flow/commands';
import { getSelectedEmail } from '@/features/flow/selection';
import { filterByLabel } from '@/features/search/run';
import { changeLabels } from '@/features/bulk/ops';
import { isEditableLabel, useLabelsStore, type MailLabel } from './store';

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
  const labels = await loadLabels();
  if (labels.length === 0) return noLabels();
  return labels.map((label) => ({
    id: `go-label:${label.id}`,
    title: label.name,
    group: 'Labels',
    run: () => filterByLabel(label.id, label.name),
  }));
};

export const applyLabelCommands = async (): Promise<Command[] | void> => {
  const email = getSelectedEmail();
  if (!email) return;
  const labels = (await loadLabels()).filter(isEditableLabel);
  if (labels.length === 0) return noLabels();
  return labels.map((label) => ({
    id: `apply-label:${label.id}`,
    title: label.name,
    group: 'Apply label',
    run: async () => {
      await changeLabels([email], { add: [label.id], remove: [] });
      toast.success(`Labelled ${label.name}`);
    },
  }));
};
