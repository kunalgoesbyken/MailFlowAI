import { toast } from 'sonner';
import { toastError } from '@/lib/error-message';
import { cleanupService } from './service';
import { useCleanupStore } from './store';

let scanController: AbortController | null = null;

const isCurrent = (controller: AbortController): boolean =>
  scanController === controller && useCleanupStore.getState().phase === 'scanning';

export const startScan = async (): Promise<void> => {
  scanController?.abort();
  const controller = new AbortController();
  scanController = controller;
  const { patch, scanLimit } = useCleanupStore.getState();
  patch({
    phase: 'scanning',
    progress: { done: 0, total: 0, failed: 0 },
    messages: [],
    selectedSenders: new Set(),
    selectedCold: new Set(),
    knownCorrespondents: null,
    verdicts: new Map(),
    followUp: null,
  });

  try {
    const result = await cleanupService.scanInbox(scanLimit, {
      signal: controller.signal,
      onProgress: (progress) => {
        if (isCurrent(controller)) patch({ progress });
      },
    });
    if (!isCurrent(controller)) return;
    patch({ phase: 'ready', messages: result.messages, failedCount: result.failed, coldLabelId: result.coldLabelId });
    if (controller.signal.aborted) toast.info('Scan cancelled. Showing what was read so far.');
  } catch (error) {
    if (!isCurrent(controller)) return;
    patch({ phase: 'idle' });
    toastError(error, 'Scan failed');
  }
};

export const cancelScan = (): void => scanController?.abort();

useCleanupStore.subscribe((state, previous) => {
  if (previous.phase === 'scanning' && state.phase === 'idle') cancelScan();
});
