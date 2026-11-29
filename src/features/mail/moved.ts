import { useAppStore } from '@/store';

export const applyMoved = (moved: ReadonlyMap<string, string>): void => {
  for (const [from, to] of moved) {
    const state = useAppStore.getState();
    state.updateEmail(from, { id: to });
    if (state.activeThread?.some((email) => email.id === from)) {
      state.setActiveThread(state.activeThread.map((email) => (email.id === from ? { ...email, id: to } : email)));
    }
    if (state.selectedEmailId === from) state.setSelectedEmailId(to);
  }
};
