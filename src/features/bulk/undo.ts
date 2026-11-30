import { toast } from 'sonner';
import { toastError } from '@/lib/error-message';
import type { Revert } from './ops';

const UNDO_TOAST_MS = 8_000;

export const showUndoToast = (message: string, revert: Revert): void => {
  toast.success(message, {
    duration: UNDO_TOAST_MS,
    action: {
      label: 'Undo',
      onClick: () => {
        revert().catch((error: unknown) => toastError(error, 'Could not undo that'));
      },
    },
  });
};
