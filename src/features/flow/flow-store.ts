import { create } from 'zustand';

export type Overlay = 'palette' | 'help' | 'snippets' | 'snooze';

type FlowState = {
  overlay: Overlay | null;
  snoozeEmailId: string | null;
  remindInDays: number | null;
  composeRestoreNonce: number;
  dueReminderCount: number;
  openOverlay: (overlay: Overlay) => void;
  toggleOverlay: (overlay: Overlay) => void;
  closeOverlay: () => void;
  openSnooze: (emailId: string) => void;
  setRemindInDays: (days: number | null) => void;
  requestComposeRestore: () => void;
  setDueReminderCount: (count: number) => void;
};

export const useFlowStore = create<FlowState>((set) => ({
  overlay: null,
  snoozeEmailId: null,
  remindInDays: null,
  composeRestoreNonce: 0,
  dueReminderCount: 0,

  openOverlay: (overlay) => set({ overlay }),
  toggleOverlay: (overlay) => set((state) => ({ overlay: state.overlay === overlay ? null : overlay })),
  closeOverlay: () => set({ overlay: null }),
  openSnooze: (emailId) => set({ overlay: 'snooze', snoozeEmailId: emailId }),
  setRemindInDays: (days) => set({ remindInDays: days }),
  requestComposeRestore: () => set((state) => ({ composeRestoreNonce: state.composeRestoreNonce + 1 })),
  setDueReminderCount: (count) => set({ dueReminderCount: count }),
}));
