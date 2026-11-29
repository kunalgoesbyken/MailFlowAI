import { create } from 'zustand';
import { useAppStore } from '@/store';
import { DEFAULT_FILTERS, type SenderFilters, type SenderSort } from './senders';
import type { ColdVerdict, ScanProgress, ScannedMessage } from './types';

export type CleanupTab = 'senders' | 'cold';
export type ScanPhase = 'idle' | 'scanning' | 'ready';

export type FollowUp = { key: string; name: string };

type CleanupState = {
  tab: CleanupTab;
  phase: ScanPhase;
  scanLimit: number;
  progress: ScanProgress;
  failedCount: number;
  messages: ScannedMessage[];
  coldLabelId: string | null;
  sort: SenderSort;
  filters: SenderFilters;
  selectedSenders: Set<string>;
  unsubscribed: Set<string>;
  followUp: FollowUp | null;
  knownCorrespondents: Set<string> | null;
  verdicts: ReadonlyMap<string, ColdVerdict>;
  selectedCold: Set<string>;
  archiveCold: boolean;
  busy: boolean;
};

type CleanupStore = CleanupState & {
  patch: (update: Partial<CleanupState>) => void;
  reset: () => void;
};

export const DEFAULT_SCAN_LIMIT = 500;

const initialState = (): CleanupState => ({
  tab: 'senders',
  phase: 'idle',
  scanLimit: DEFAULT_SCAN_LIMIT,
  progress: { done: 0, total: 0, failed: 0 },
  failedCount: 0,
  messages: [],
  coldLabelId: null,
  sort: 'count',
  filters: DEFAULT_FILTERS,
  selectedSenders: new Set(),
  unsubscribed: new Set(),
  followUp: null,
  knownCorrespondents: null,
  verdicts: new Map(),
  selectedCold: new Set(),
  archiveCold: false,
  busy: false,
});

export const useCleanupStore = create<CleanupStore>()((set) => ({
  ...initialState(),
  patch: (update) => set(update),
  reset: () => set(initialState()),
}));

useAppStore.subscribe((state, previous) => {
  const signedOut = previous.isAuthenticated && !state.isAuthenticated;
  const switched = Boolean(previous.user) && state.user?.emailAddress !== previous.user?.emailAddress;
  if (signedOut || switched) useCleanupStore.getState().reset();
});
