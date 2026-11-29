import { create } from 'zustand';

type Overlay = { kind: 'palette' } | { kind: 'help' } | { kind: 'snippets' } | { kind: 'sync' } | { kind: 'snooze'; emailId: string };

type OverlayKind = Overlay['kind'];

type PlainOverlayKind = Exclude<OverlayKind, 'snooze'>;

type FlowState = {
  overlay: Overlay | null;
  remindInDays: number | null;
  composeRestoreNonce: number;
  dueReminderCount: number;
  openOverlay: (kind: PlainOverlayKind) => void;
  toggleOverlay: (kind: PlainOverlayKind) => void;
  closeOverlay: () => void;
  openSnooze: (emailId: string) => void;
  setRemindInDays: (days: number | null) => void;
  requestComposeRestore: () => void;
  setDueReminderCount: (count: number) => void;
};

export const useFlowStore = create<FlowState>((set) => ({
  overlay: null,
  remindInDays: null,
  composeRestoreNonce: 0,
  dueReminderCount: 0,

  openOverlay: (kind) => set({ overlay: { kind } }),
  toggleOverlay: (kind) => set((state) => ({ overlay: state.overlay?.kind === kind ? null : { kind } })),
  closeOverlay: () => set({ overlay: null }),
  openSnooze: (emailId) => set({ overlay: { kind: 'snooze', emailId } }),
  setRemindInDays: (days) => set({ remindInDays: days }),
  requestComposeRestore: () => set((state) => ({ composeRestoreNonce: state.composeRestoreNonce + 1 })),
  setDueReminderCount: (count) => set({ dueReminderCount: count }),
}));

export const useOverlayOpen = (kind: OverlayKind): boolean => useFlowStore((state) => state.overlay?.kind === kind);
