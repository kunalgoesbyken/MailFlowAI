import { create } from 'zustand';
import type { AppState, AppStore, ComposeDraft, ComposeExit, QueryMatches, SearchState } from './types';
import { FOLDERS, isFolder, mapFolders, type Email, type FolderPaginationState } from '@/types/email';

const initialPagination = (): FolderPaginationState => ({ status: 'idle', nextPageToken: null, lastLoadedAt: null });

const blankDraft = (): ComposeDraft => ({
  draftKey: crypto.randomUUID(),
  to: '',
  subject: '',
  body: '',
  cc: '',
  bcc: '',
  isAIComposed: false,
});

const initialSearch: SearchState = { results: [], query: '', timestamp: null, isSearchMode: false };

const NO_MATCHES: QueryMatches = { folder: null, phrase: '', emails: [], nextPageToken: null, loading: false };

const unsentAfter = (state: AppStore, exit: ComposeExit): ComposeDraft | null => {
  if (exit.kind === 'edited') return exit.draft;
  if (exit.kind === 'sent' && state.compose === state.unsentDraft) return null;
  return state.unsentDraft;
};

const patchList = (list: Email[], id: string, updates: Partial<Email>): Email[] =>
  list.some((email) => email.id === id) ? list.map((email) => (email.id === id ? { ...email, ...updates } : email)) : list;

const initialState = (): AppState => ({
  user: null,
  isAuthenticated: false,

  currentView: 'inbox',
  selectedEmailId: null,
  activeThread: null,

  emails: mapFolders(() => []),
  filters: mapFolders(() => ({})),
  pagination: mapFolders(initialPagination),

  search: initialSearch,
  queryMatches: NO_MATCHES,
  compose: null,
  unsentDraft: null,
  sortOrder: 'newest',
});

export const useAppStore = create<AppStore>()((set, get) => ({
  ...initialState(),

  setUser: (user) => set({ user, isAuthenticated: user !== null }),

  logout: () => set(initialState()),

  setCurrentView: (view) => set({ currentView: view, selectedEmailId: null }),
  setSelectedEmailId: (id) => set({ selectedEmailId: id }),
  setActiveThread: (thread) => set({ activeThread: thread }),

  setEmails: (folder, emails) => set((state) => ({ emails: { ...state.emails, [folder]: emails } })),

  updateEmail: (id, updates) =>
    set((state) => {
      const emails = mapFolders((folder) => patchList(state.emails[folder], id, updates));
      const results = patchList(state.search.results, id, updates);
      const matches = patchList(state.queryMatches.emails, id, updates);
      const foldersUnchanged = FOLDERS.every((folder) => emails[folder] === state.emails[folder]);

      if (foldersUnchanged && results === state.search.results && matches === state.queryMatches.emails) return state;

      return {
        emails: foldersUnchanged ? state.emails : emails,
        search: results === state.search.results ? state.search : { ...state.search, results },
        queryMatches: matches === state.queryMatches.emails ? state.queryMatches : { ...state.queryMatches, emails: matches },
      };
    }),

  setFolderStatus: (folder, status) =>
    set((state) => ({ pagination: { ...state.pagination, [folder]: { ...state.pagination[folder], status } } })),

  setFolderPage: (folder, page) =>
    set((state) => ({
      emails: { ...state.emails, [folder]: page.emails },
      pagination: {
        ...state.pagination,
        [folder]: { status: 'success', nextPageToken: page.nextPageToken, lastLoadedAt: Date.now() },
      },
    })),

  setFilters: (filters) =>
    set((state) =>
      isFolder(state.currentView)
        ? { filters: { ...state.filters, [state.currentView]: filters } }
        : state
    ),

  clearFilters: () => get().setFilters({}),

  setSearchResults: (results, query) => set({ search: { results, query, timestamp: Date.now(), isSearchMode: true } }),
  clearSearch: () => set({ search: initialSearch }),
  setQueryMatches: (queryMatches) => set({ queryMatches }),
  clearQueryMatches: () => set((state) => (state.queryMatches === NO_MATCHES ? state : { queryMatches: NO_MATCHES })),

  setSortOrder: (order) => set({ sortOrder: order }),

  openCompose: (draft) =>
    set((state) => ({ compose: draft ? { ...blankDraft(), ...draft } : (state.unsentDraft ?? blankDraft()) })),
  closeCompose: (exit) => set((state) => ({ compose: null, unsentDraft: unsentAfter(state, exit) })),
}));
