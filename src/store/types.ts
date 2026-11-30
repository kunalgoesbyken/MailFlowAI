import type {
  Email,
  FilterState,
  Folder,
  FolderPage,
  FolderPaginationState,
  PaginationStatus,
  ReplyTarget,
  SortOrder,
  UserProfile,
  ViewType,
} from '@/types/email';

export type SearchState = {
  results: Email[];
  query: string;
  timestamp: number | null;
  isSearchMode: boolean;
};

export type QueryMatches = {
  folder: Folder | null;
  phrase: string;
  emails: Email[];
  nextPageToken: string | null;
  loading: boolean;
};

export type ComposeDraft = {
  draftKey: string;
  to: string;
  subject: string;
  body: string;
  cc: string;
  bcc: string;
  isAIComposed: boolean;
  replyTo?: ReplyTarget;
};

export type ComposeExit = { kind: 'sent' } | { kind: 'untouched' } | { kind: 'edited'; draft: ComposeDraft | null };

export type AppState = {
  user: UserProfile | null;
  isAuthenticated: boolean;

  currentView: ViewType;
  selectedEmailId: string | null;
  activeThread: Email[] | null;

  emails: Record<Folder, Email[]>;
  filters: Record<Folder, FilterState>;
  pagination: Record<Folder, FolderPaginationState>;

  search: SearchState;
  queryMatches: QueryMatches;
  compose: ComposeDraft | null;
  unsentDraft: ComposeDraft | null;
  sortOrder: SortOrder;
};

type AppActions = {
  setUser: (user: UserProfile | null) => void;
  logout: () => void;

  setCurrentView: (view: ViewType) => void;
  setSelectedEmailId: (id: string | null) => void;
  setActiveThread: (thread: Email[] | null) => void;

  setEmails: (folder: Folder, emails: Email[]) => void;
  updateEmail: (id: string, updates: Partial<Email>) => void;
  setFolderStatus: (folder: Folder, status: PaginationStatus) => void;
  setFolderPage: (folder: Folder, page: FolderPage) => void;

  setFilters: (filters: FilterState) => void;
  clearFilters: () => void;

  setSearchResults: (results: Email[], query: string) => void;
  clearSearch: () => void;
  setQueryMatches: (matches: QueryMatches) => void;
  clearQueryMatches: () => void;

  setSortOrder: (order: SortOrder) => void;

  openCompose: (draft?: Partial<ComposeDraft>) => void;
  closeCompose: (exit: ComposeExit) => void;
};

export type AppStore = AppState & AppActions;
