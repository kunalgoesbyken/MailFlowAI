import { toast } from 'sonner';

export const toastError = (error: unknown, fallback: string): void => {
  toast.error(error instanceof Error ? error.message : fallback);
};
