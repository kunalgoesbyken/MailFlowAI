import { toast } from 'sonner';
import { toastError } from '@/lib/error-message';
import { useAppStore } from '@/store';
import { isDemoMode } from '@/features/demo/is-demo';

const SUCCESS_DURATION_MS = 4000;
const ERROR_DURATION_MS = 6000;

export function showSendSuccess(): void {
  toast.success(isDemoMode() ? 'Demo: not sent. A copy is in your Sent folder.' : 'Email sent successfully!', {
    duration: SUCCESS_DURATION_MS,
    action: {
      label: 'View in Sent',
      onClick: () => useAppStore.getState().setCurrentView('sent'),
    },
  });
}

export function showSendError(error: unknown, onRetry?: () => void): void {
  toastError(error, 'Failed to send email', {
    duration: ERROR_DURATION_MS,
    action: onRetry ? { label: 'Retry', onClick: onRetry } : undefined,
  });
}
