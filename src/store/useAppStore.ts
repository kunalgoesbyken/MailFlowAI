import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AppStore } from '@/types/store';
import type { ComposeDraft, Email, FolderPaginationState } from '@/types/email';
import { isFolder } from '@/lib/folders';
import { demoScopedKey } from '@/features/demo/is-demo';

const initialPagination = (): FolderPaginationState => ({ nextPageToken: null, status: 'idle', lastLoadedAt: null });

const EMPTY_SEARCH: AppStore['search'] = { results: [], query: '', timestamp: null, isSearchMode: false };

const EMPTY_DRAFT: ComposeDraft = { to: '', subject: '', body: '', cc: '', bcc: '', isAIComposed: false };

const patchEmail = (list: Email[], id: string, updates: Partial<Email>): Email[] =>
  list.some((email) => email.id === id) ? list.map((email) => (email.id === id ? { ...email, ...updates } : email)) : list;

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      accessToken: null,
      currentView: 'inbox',
      selectedEmailId: null,
      activeThread: null,
      emails: { inbox: [], sent: [] },
      filters: { inbox: {}, sent: {} },
      pagination: { inbox: initialPagination(), sent: initialPagination() },
      search: EMPTY_SEARCH,
      sortOrder: 'newest',
      compose: null,

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setAccessToken: (accessToken) => set({ accessToken }),
      setIsAuthenticated: (isAuthenticated) => set({ isAuthenticated }),
      logout: () => set({ user: null, isAuthenticated: false, accessToken: null, emails: { inbox: [], sent: [] } }),

      setCurrentView: (currentView) => set({ currentView, selectedEmailId: null }),
      setSelectedEmailId: (selectedEmailId) => set({ selectedEmailId }),
      setActiveThread: (activeThread) => set({ activeThread }),

      setEmails: (folder, emails) => set((state) => ({ emails: { ...state.emails, [folder]: emails } })),

      updateEmail: (id, updates) =>
        set((state) => {
          const inbox = patchEmail(state.emails.inbox, id, updates);
          const sent = patchEmail(state.emails.sent, id, updates);
          const results = patchEmail(state.search.results, id, updates);
          if (inbox === state.emails.inbox && sent === state.emails.sent && results === state.search.results) return state;
          return {
            emails: { inbox, sent },
            search: results === state.search.results ? state.search : { ...state.search, results },
          };
        }),

      setFilters: (filters) =>
        set((state) => (isFolder(state.currentView) ? { filters: { ...state.filters, [state.currentView]: filters } } : state)),
      clearFilters: () =>
        set((state) => (isFolder(state.currentView) ? { filters: { ...state.filters, [state.currentView]: {} } } : state)),

      setSearchResults: (results, query) => set({ search: { results, query, timestamp: Date.now(), isSearchMode: true } }),
      clearSearch: () => set({ search: EMPTY_SEARCH }),

      setSortOrder: (sortOrder) => set({ sortOrder }),

      openCompose: (draft) => set({ compose: { ...EMPTY_DRAFT, ...draft } }),
      closeCompose: () => set({ compose: null }),

      setPagination: (folder, updates) =>
        set((state) => ({ pagination: { ...state.pagination, [folder]: { ...state.pagination[folder], ...updates } } })),
    }),
    {
      name: demoScopedKey('ai-mail-app-storage'),
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
      skipHydration: true,
    }
  )
);
