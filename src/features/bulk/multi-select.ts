import { create } from 'zustand';
import { useAppStore } from '@/store';

type MultiSelectState = {
  ids: ReadonlySet<string>;
  anchor: string | null;
  order: readonly string[];
  setOrder: (order: readonly string[]) => void;
  toggle: (id: string, extendRange?: boolean) => void;
  setMany: (ids: string[], selected: boolean) => void;
  replace: (ids: string[]) => void;
  clear: () => void;
};

const EMPTY: ReadonlySet<string> = new Set();

const rangeBetween = (order: readonly string[], from: string, to: string): string[] | null => {
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  if (start === -1 || end === -1) return null;
  return order.slice(Math.min(start, end), Math.max(start, end) + 1);
};

export const useMultiSelect = create<MultiSelectState>((set) => ({
  ids: EMPTY,
  anchor: null,
  order: [],
  setOrder: (order) => set({ order }),
  toggle: (id, extendRange = false) =>
    set((state) => {
      const ids = new Set(state.ids);
      const range = extendRange && state.anchor !== null ? rangeBetween(state.order, state.anchor, id) : null;
      if (range) for (const rangeId of range) ids.add(rangeId);
      else if (!ids.delete(id)) ids.add(id);
      return { ids, anchor: id };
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
  replace: (ids) => set({ ids: new Set(ids), anchor: null }),
  clear: () => set((state) => (state.ids.size === 0 ? state : { ids: EMPTY, anchor: null })),
}));

useAppStore.subscribe((state, previous) => {
  const listChanged =
    state.currentView !== previous.currentView ||
    state.search.isSearchMode !== previous.search.isSearchMode ||
    state.search.query !== previous.search.query ||
    state.user?.emailAddress !== previous.user?.emailAddress;
  if (listChanged) useMultiSelect.getState().clear();
});
