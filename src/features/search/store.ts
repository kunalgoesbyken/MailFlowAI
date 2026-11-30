import { create } from 'zustand';
import { useAppStore } from '@/store';
import type { SearchField, SearchFilters } from '@/services/mail/search/filters';

export type SearchScope =
  | { kind: 'label'; labelId: string; name: string }
  | { kind: 'query'; query: string }
  | { kind: 'filters'; filters: SearchFilters; title: string };

export type SearchDraft = { text: string; filters: SearchFilters; isFallback: boolean };

export type ActiveSearch = {
  scope: SearchScope;
  nextPageToken: string | null;
  loadingMore: boolean;
  ignored: SearchField[];
};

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
  if (!a || !b) return false;
  if (a.kind === 'label') return b.kind === 'label' && a.labelId === b.labelId;
  if (a.kind === 'query') return b.kind === 'query' && a.query === b.query;
  return b.kind === 'filters' && JSON.stringify(a.filters) === JSON.stringify(b.filters);
};

export const activeLabelId = (active: ActiveSearch | null): string | null =>
  active?.scope.kind === 'label' ? active.scope.labelId : null;

useAppStore.subscribe((state, previous) => {
  if (state.currentView !== previous.currentView && state.search.isSearchMode) state.clearSearch();
  if (previous.search.isSearchMode && !state.search.isSearchMode) useSearchStore.getState().setActive(null);
});
