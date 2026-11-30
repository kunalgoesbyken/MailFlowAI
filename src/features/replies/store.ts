import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isDemoMode } from '@/features/demo/is-demo';
import { accountScopedStorage, rehydrateOnAccountChange } from '@/features/accounts/scoped-storage';

export const REPLY_TRACKING_MODES = ['unset', 'on', 'off'] as const;

export type ReplyTrackingMode = (typeof REPLY_TRACKING_MODES)[number];

type ReplyTrackingState = {
  mode: ReplyTrackingMode;
  checkpoint: number | null;
  hydrated: boolean;
  revision: number;
  setMode: (mode: ReplyTrackingMode) => void;
  setCheckpoint: (checkpoint: number) => void;
  bumpRevision: () => void;
};

const STORAGE_KEY = 'mailflow-replies';

type Persisted = Pick<ReplyTrackingState, 'mode' | 'checkpoint'>;

const DEFAULTS: Persisted = { mode: 'unset', checkpoint: null };

export const useReplyTrackingStore = create<ReplyTrackingState>()(
  persist(
    (set) => ({
      mode: 'unset',
      checkpoint: null,
      hydrated: false,
      revision: 0,
      setMode: (mode) => set({ mode }),
      setCheckpoint: (checkpoint) => set({ checkpoint }),
      bumpRevision: () => set((state) => ({ revision: state.revision + 1 })),
    }),
    {
      name: STORAGE_KEY,
      storage: accountScopedStorage(),
      partialize: (state): Persisted => ({ mode: state.mode, checkpoint: isDemoMode() ? null : state.checkpoint }),
      merge: (persisted, current) => ({ ...current, ...DEFAULTS, ...(persisted as Partial<Persisted> | undefined) }),
      skipHydration: true,
      onRehydrateStorage: () => () => useReplyTrackingStore.setState({ hydrated: true }),
    }
  )
);

rehydrateOnAccountChange(() => useReplyTrackingStore.persist.rehydrate());
