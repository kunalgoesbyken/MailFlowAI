import { create } from 'zustand';
import { useAppStore } from '@/store';

type MultiSelectState = {
  ids: ReadonlySet<string>;
  toggle: (id: string) => void;
  setMany: (ids: string[], selected: boolean) => void;
  replace: (ids: string[]) => void;
  clear: () => void;
};

const EMPTY: ReadonlySet<string> = new Set();

export const useMultiSelect = create<MultiSelectState>((set) => ({
  ids: EMPTY,
  toggle: (id) =>
    set((state) => {
      const ids = new Set(state.ids);
      if (!ids.delete(id)) ids.add(id);
      return { ids };
    }),
  setMany: (targets, selected) =>
    set((state) => {
      const ids = new Set(state.ids);
      for (const id of targets) {
        if (selected) ids.add(id);
        else ids.delete(id);
      }
      return { ids };
    }),
  replace: (ids) => set({ ids: new Set(ids) }),
  clear: () => set((state) => (state.ids.size === 0 ? state : { ids: EMPTY })),
}));

useAppStore.subscribe((state, previous) => {
  const listChanged =
    state.currentView !== previous.currentView ||
    state.search.isSearchMode !== previous.search.isSearchMode ||
    state.search.query !== previous.search.query ||
    state.user?.emailAddress !== previous.user?.emailAddress;
  if (listChanged) useMultiSelect.getState().clear();
});
