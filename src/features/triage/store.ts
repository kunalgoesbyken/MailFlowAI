import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LabelIndex } from './label-service';
import type { TriageCategory } from './categories';
import { accountScopedStorage, rehydrateOnAccountChange } from '@/features/accounts/scoped-storage';

export type TriageTab = 'all' | TriageCategory;
export const TRIAGE_MODES = ['unset', 'on', 'off'] as const;

export type TriageMode = (typeof TRIAGE_MODES)[number];
export type TriageStatus = 'idle' | 'running' | 'backoff' | 'paused' | 'error';

export type TriageProgress = {
  status: TriageStatus;
  done: number;
  total: number;
  message: string | null;
};

type TriageState = TriageProgress & {
  mode: TriageMode;
  lastDigestAt: number | null;
  hydrated: boolean;
  activeTab: TriageTab;
  labelIndex: LabelIndex;
  attempted: ReadonlySet<string>;
};

type TriageActions = {
  setMode: (mode: TriageMode) => void;
  setActiveTab: (tab: TriageTab) => void;
  setLabelIndex: (index: LabelIndex) => void;
  markAttempted: (ids: string[]) => void;
  setProgress: (progress: Partial<TriageProgress>) => void;
  markDigest: (at: number) => void;
  resetSession: () => void;
};

const initialSession = {
  status: 'idle' as TriageStatus,
  done: 0,
  total: 0,
  message: null as string | null,
  activeTab: 'all' as TriageTab,
  labelIndex: new Map() as LabelIndex,
  attempted: new Set<string>() as ReadonlySet<string>,
};

const STORAGE_KEY = 'mailflow-triage';

export const useTriageStore = create<TriageState & TriageActions>()(
  persist(
    (set) => ({
      ...initialSession,
      mode: 'unset',
      lastDigestAt: null,
      hydrated: false,

      setMode: (mode) => set({ mode }),
      setActiveTab: (activeTab) => set({ activeTab }),
      setLabelIndex: (labelIndex) => set({ labelIndex }),
      markAttempted: (ids) => set((state) => ({ attempted: new Set([...state.attempted, ...ids]) })),
      setProgress: (progress) => set(progress),
      markDigest: (lastDigestAt) => set({ lastDigestAt }),
      resetSession: () => set(initialSession),
    }),
    {
      name: STORAGE_KEY,
      storage: accountScopedStorage(),
      partialize: (state) => ({ mode: state.mode, lastDigestAt: state.lastDigestAt }),
      skipHydration: true,
      onRehydrateStorage: () => () => useTriageStore.setState({ hydrated: true }),
    }
  )
);

rehydrateOnAccountChange(() => useTriageStore.persist.rehydrate());
