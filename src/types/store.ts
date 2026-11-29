import type { Email, FilterState, Folder, FolderPage, FolderPaginationState, PaginationStatus, SortOrder, UserProfile, ViewType } from './email';

export type SearchState = {
  results: Email[];
  query: string;
  timestamp: number | null;
  isSearchMode: boolean;
};

export type ComposeState = {
  isOpen: boolean;
  to: string;
  subject: string;
  body: string;
  cc?: string;
  bcc?: string;
  isAIComposed: boolean;
};

export type AppState = {
  user: UserProfile | null;
  isAuthenticated: boolean;

  currentView: ViewType;
  selectedEmailId: string | null;
  activeThread: Email[] | null;
  isThreadLoading: boolean;

  emails: Record<Folder, Email[]>;
  filters: Record<Folder, FilterState>;
  pagination: Record<Folder, FolderPaginationState>;

  search: SearchState;
  compose: ComposeState;
  sortOrder: SortOrder;
};

export type AppActions = {
  setUser: (user: UserProfile | null) => void;
  logout: () => void;

  setCurrentView: (view: ViewType) => void;
  setSelectedEmailId: (id: string | null) => void;
  setActiveThread: (thread: Email[] | null) => void;
  setIsThreadLoading: (loading: boolean) => void;

  setEmails: (folder: Folder, emails: Email[]) => void;
  updateEmail: (id: string, updates: Partial<Email>) => void;
  setFolderStatus: (folder: Folder, status: PaginationStatus) => void;
  setFolderPage: (folder: Folder, page: FolderPage) => void;

  setFilters: (filters: FilterState) => void;
  clearFilters: () => void;
  getCurrentFilters: () => FilterState;

  setSearchResults: (results: Email[], query: string) => void;
  clearSearch: () => void;

  setSortOrder: (order: SortOrder) => void;

  setCompose: (compose: ComposeState) => void;
  openCompose: (draft: Partial<Omit<ComposeState, 'isOpen'>>) => void;
  resetCompose: () => void;
};

export type AppStore = AppState & AppActions;
