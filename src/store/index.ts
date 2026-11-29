import { create } from 'zustand';
import type { AppStore, ComposeDraft, ComposeExit, SearchState } from './types';
import { isFolder, type Email, type FolderPaginationState } from '@/types/email';

const initialPagination = (): FolderPaginationState => ({ status: 'idle', nextPageToken: null, lastLoadedAt: null });

const EMPTY_DRAFT: ComposeDraft = { to: '', subject: '', body: '', cc: '', bcc: '', isAIComposed: false };

const initialSearch: SearchState = { results: [], query: '', timestamp: null, isSearchMode: false };

const unsentAfter = (state: AppStore, exit: ComposeExit): ComposeDraft | null => {
  if (exit.kind === 'edited') return exit.draft;
  if (exit.kind === 'sent' && state.compose === state.unsentDraft) return null;
  return state.unsentDraft;
};

const patchList = (list: Email[], id: string, updates: Partial<Email>): Email[] =>
  list.some((email) => email.id === id) ? list.map((email) => (email.id === id ? { ...email, ...updates } : email)) : list;

export const useAppStore = create<AppStore>()((set, get) => ({
  user: null,
  isAuthenticated: false,

  currentView: 'inbox',
  selectedEmailId: null,
  activeThread: null,

  emails: { inbox: [], sent: [] },
  filters: { inbox: {}, sent: {} },
  pagination: { inbox: initialPagination(), sent: initialPagination() },

  search: initialSearch,
  compose: null,
  unsentDraft: null,
  sortOrder: 'newest',

  setUser: (user) => set({ user, isAuthenticated: user !== null }),

  logout: () =>
    set({
      user: null,
      isAuthenticated: false,
      emails: { inbox: [], sent: [] },
      pagination: { inbox: initialPagination(), sent: initialPagination() },
      compose: null,
      unsentDraft: null,
    }),

  setCurrentView: (view) => set({ currentView: view, selectedEmailId: null }),
  setSelectedEmailId: (id) => set({ selectedEmailId: id }),
  setActiveThread: (thread) => set({ activeThread: thread }),

  setEmails: (folder, emails) => set((state) => ({ emails: { ...state.emails, [folder]: emails } })),

  updateEmail: (id, updates) =>
    set((state) => {
      const inbox = patchList(state.emails.inbox, id, updates);
      const sent = patchList(state.emails.sent, id, updates);
      const results = patchList(state.search.results, id, updates);

      if (inbox === state.emails.inbox && sent === state.emails.sent && results === state.search.results) {
        return state;
      }

      return {
        emails: { inbox, sent },
        search: results === state.search.results ? state.search : { ...state.search, results },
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

  setSortOrder: (order) => set({ sortOrder: order }),

  openCompose: (draft) =>
    set((state) => ({ compose: draft ? { ...EMPTY_DRAFT, ...draft } : (state.unsentDraft ?? EMPTY_DRAFT) })),
  closeCompose: (exit) => set((state) => ({ compose: null, unsentDraft: unsentAfter(state, exit) })),
}));
