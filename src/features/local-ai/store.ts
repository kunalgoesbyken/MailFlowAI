import { create } from 'zustand';
import { detectAvailability } from './availability';
import { DOWNLOAD_POLL_MS } from './constants';
import { LOCAL_AI_ERROR, LocalAiError, isAbort, toLocalAiError } from './errors';
import type { LocalAvailability } from './prompt-api';
import { openSession } from './session';

export type LocalAiStatus = 'checking' | 'unsupported' | 'needs-download' | 'downloading' | 'ready';

type LocalAiState = {
  status: LocalAiStatus;
  progress: number | null;
  error: string | null;
  setupOpen: boolean;
  justDownloaded: boolean;
};

const STATUS_BY_AVAILABILITY: Record<LocalAvailability, LocalAiStatus> = {
  unavailable: 'unsupported',
  downloadable: 'needs-download',
  downloading: 'downloading',
  available: 'ready',
};

const SETUP_SYSTEM = 'Reply with the word ready.';

export const useLocalAiStore = create<LocalAiState>()(() => ({ status: 'checking', progress: null, error: null, setupOpen: false, justDownloaded: false }));

let checking: Promise<LocalAiStatus> | null = null;
let downloading: Promise<void> | null = null;
let pollTimer: ReturnType<typeof setTimeout> | undefined;

const stopPolling = (): void => clearTimeout(pollTimer);

const schedulePoll = (): void => {
  stopPolling();
  pollTimer = setTimeout(() => void refreshLocalAi(), DOWNLOAD_POLL_MS);
};

export const refreshLocalAi = (): Promise<LocalAiStatus> => {
  checking ??= detectAvailability()
    .then((availability) => {
      const status = STATUS_BY_AVAILABILITY[availability];
      useLocalAiStore.setState((state) => ({
        status,
        progress: status === 'ready' ? null : state.progress,
        error: status === 'ready' ? null : state.error,
      }));
      if (status === 'downloading' && !downloading) schedulePoll();
      else stopPolling();
      return status;
    })
    .finally(() => {
      checking = null;
    });
  return checking;
};

const trackDownload = async (): Promise<void> => {
  useLocalAiStore.setState({ status: 'downloading', progress: 0, error: null });
  try {
    const session = await openSession({
      system: SETUP_SYSTEM,
      monitor: (monitor) =>
        monitor.addEventListener('downloadprogress', (event) => useLocalAiStore.setState({ progress: event.loaded })),
    });
    session.destroy();
  } catch (error) {
    const failure = isAbort(error) ? error : toLocalAiError(error);
    useLocalAiStore.setState({ error: failure instanceof Error ? failure.message : null });
  }
};

export const downloadLocalAi = (): Promise<void> => {
  downloading ??= trackDownload()
    .then(() => refreshLocalAi())
    .then((status) => useLocalAiStore.setState({ justDownloaded: status === 'ready' }))
    .finally(() => {
      downloading = null;
    });
  return downloading;
};

export const acknowledgeLocalAiReady = (): void => useLocalAiStore.setState({ justDownloaded: false });

export const openLocalAiSetup = (): void => useLocalAiStore.setState({ setupOpen: true });

export const closeLocalAiSetup = (): void => useLocalAiStore.setState({ setupOpen: false });

const NOT_READY_CODE = {
  unsupported: LOCAL_AI_ERROR.unsupported,
  'needs-download': LOCAL_AI_ERROR.needsDownload,
  downloading: LOCAL_AI_ERROR.downloading,
  checking: LOCAL_AI_ERROR.failed,
} as const;

export const settleLocalAiStatus = (): Promise<LocalAiStatus> =>
  useLocalAiStore.getState().status === 'checking' ? refreshLocalAi() : Promise.resolve(useLocalAiStore.getState().status);

export const ensureLocalAiReady = async (): Promise<void> => {
  const status = await settleLocalAiStatus();
  if (status === 'ready') return;
  openLocalAiSetup();
  throw new LocalAiError(NOT_READY_CODE[status]);
};
