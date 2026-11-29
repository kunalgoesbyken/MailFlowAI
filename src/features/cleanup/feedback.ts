import { toast } from 'sonner';

export const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

export const toastError = (error: unknown, fallback: string): void => {
  toast.error(error instanceof Error ? error.message : fallback);
};
