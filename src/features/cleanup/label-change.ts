import { toast } from 'sonner';
import { plural } from '@/lib/plural';
import type { LabelChange, ModifyOutcome } from '@/services/mail/types';
import { applyChangeLocally, invertChange } from './actions';
import { toastError } from '@/lib/error-message';
import { cleanupService } from './service';
import { useCleanupStore } from './store';

const UNDO_WINDOW_MS = 10_000;

const applyLocally = (ids: string[], change: LabelChange): void => {
  const { messages, patch } = useCleanupStore.getState();
  patch({ messages: applyChangeLocally(messages, new Set(ids), change) });
};

const settle = ({ done, moved }: ModifyOutcome, change: LabelChange): string[] => {
  applyLocally(done, change);
  if (moved.size === 0) return done;
  const { messages, patch } = useCleanupStore.getState();
  patch({ messages: messages.map((message) => ({ ...message, id: moved.get(message.id) ?? message.id })) });
  return done.map((id) => moved.get(id) ?? id);
};

const undoLabelChange = async (ids: string[], change: LabelChange): Promise<void> => {
  const reverse = invertChange(change);
  try {
    const undone = await cleanupService.changeLabels(ids, reverse);
    settle(undone, reverse);
    if (undone.failed.length > 0) toast.error(`Could not restore ${plural(undone.failed.length, 'message')}`);
  } catch (error) {
    toastError(error, 'Undo failed');
  }
};

export const runLabelChange = async (ids: string[], change: LabelChange, past: string): Promise<void> => {
  const { patch } = useCleanupStore.getState();
  patch({ busy: true });
  try {
    const outcome = await cleanupService.changeLabels(ids, change);
    const done = settle(outcome, change);

    if (done.length > 0) {
      toast.success(`${past} ${plural(done.length, 'message')}`, {
        duration: UNDO_WINDOW_MS,
        action: { label: 'Undo', onClick: () => void undoLabelChange(done, change) },
      });
    }
    if (outcome.failed.length > 0) toast.error(`${plural(outcome.failed.length, 'message')} could not be changed`);
  } catch (error) {
    toastError(error, 'Action failed');
  } finally {
    patch({ busy: false });
  }
};
