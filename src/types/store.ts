import type { ComposeDraft, Email, FilterState, Folder, FolderPaginationState, PaginationState, SortOrder, UserProfile, ViewType } from './email';

export interface SearchState {
  results: Email[];
  query: string;
  timestamp: number | null;
  isSearchMode: boolean;
}

export interface AppState {
  user: UserProfile | null;
  isAuthenticated: boolean;
  accessToken: string | null;
  currentView: ViewType;
  selectedEmailId: string | null;
  activeThread: Email[] | null;
  emails: Record<Folder, Email[]>;
  filters: Record<Folder, FilterState>;
  pagination: PaginationState;
  search: SearchState;
  sortOrder: SortOrder;
  compose: ComposeDraft | null;
}

export interface AppActions {
  setUser: (user: UserProfile | null) => void;
  setAccessToken: (token: string | null) => void;
  setIsAuthenticated: (isAuthenticated: boolean) => void;
  logout: () => void;
  setCurrentView: (view: ViewType) => void;
  setSelectedEmailId: (id: string | null) => void;
  setActiveThread: (thread: Email[] | null) => void;
  setEmails: (folder: Folder, emails: Email[]) => void;
  updateEmail: (id: string, updates: Partial<Email>) => void;
  setFilters: (filters: FilterState) => void;
  clearFilters: () => void;
  setSearchResults: (results: Email[], query: string) => void;
  clearSearch: () => void;
  setSortOrder: (order: SortOrder) => void;
  openCompose: (draft?: Partial<ComposeDraft>) => void;
  closeCompose: () => void;
  setPagination: (folder: Folder, updates: Partial<FolderPaginationState>) => void;
}

export interface AppStore extends AppState, AppActions {}
