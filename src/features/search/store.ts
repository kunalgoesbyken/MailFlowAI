import { create } from 'zustand';
import { useAppStore } from '@/store';

export type SearchScope = { kind: 'label'; labelId: string; name: string } | { kind: 'query'; query: string };

export type SearchDraft = { text: string; query: string; isFallback: boolean };

export type ActiveSearch = { scope: SearchScope; nextPageToken: string | null; loadingMore: boolean };

type SearchState = {
  aiMode: boolean;
  focusNonce: number;
  translating: string | null;
  draft: SearchDraft | null;
  running: SearchScope | null;
  active: ActiveSearch | null;
  setAiMode: (aiMode: boolean) => void;
  focusAiSearch: () => void;
  setTranslating: (text: string | null) => void;
  setDraft: (draft: SearchDraft | null) => void;
  setRunning: (scope: SearchScope | null) => void;
  setActive: (active: ActiveSearch | null) => void;
};

export const useSearchStore = create<SearchState>((set) => ({
  aiMode: false,
  focusNonce: 0,
  translating: null,
  draft: null,
  running: null,
  active: null,
  setAiMode: (aiMode) => set({ aiMode }),
  focusAiSearch: () => set((state) => ({ aiMode: true, focusNonce: state.focusNonce + 1 })),
  setTranslating: (translating) => set({ translating }),
  setDraft: (draft) => set({ draft }),
  setRunning: (running) => set({ running }),
  setActive: (active) => set({ active }),
}));

export const isSameScope = (a: SearchScope | null, b: SearchScope | null): boolean => {
  if (!a || !b || a.kind !== b.kind) return false;
  return a.kind === 'label' ? b.kind === 'label' && a.labelId === b.labelId : b.kind === 'query' && a.query === b.query;
};

export const activeLabelId = (active: ActiveSearch | null): string | null =>
  active?.scope.kind === 'label' ? active.scope.labelId : null;

useAppStore.subscribe((state, previous) => {
  if (state.currentView !== previous.currentView && state.search.isSearchMode) state.clearSearch();
  if (previous.search.isSearchMode && !state.search.isSearchMode) useSearchStore.getState().setActive(null);
});
