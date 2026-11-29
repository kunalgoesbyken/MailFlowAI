import { useAppStore } from '@/store';
import { appendPage } from '@/store/folder-pages';
import { toastError } from '@/lib/error-message';
import { getMailProvider } from '@/features/flow/mail-service';
import { FOLDER_META } from '@/features/mail/folders';
import { EMPTY_FILTERS } from '@/services/mail/search/empty-filters';
import type { Folder } from '@/types/email';

const MATCH_LIMIT = 50;
const PHRASE_QUOTES = /"/g;

export const toPhrase = (query: string | undefined): string => (query ?? '').replace(PHRASE_QUOTES, ' ').trim();

const fetchMatches = async (folder: Folder, phrase: string, cursor?: string) => {
  const { reader } = await getMailProvider();
  return reader.search({ ...EMPTY_FILTERS, ...FOLDER_META[folder].search, words: [phrase] }, { limit: MATCH_LIMIT, cursor });
};

export const loadFirstMatches = async (folder: Folder, phrase: string, isCurrent: () => boolean): Promise<void> => {
  const { setQueryMatches } = useAppStore.getState();
  setQueryMatches({ folder, phrase, emails: [], nextPageToken: null, loading: true });
  const { items, cursor } = await fetchMatches(folder, phrase);
  if (isCurrent()) setQueryMatches({ folder, phrase, emails: items, nextPageToken: cursor, loading: false });
};

export const loadMoreMatches = async (): Promise<void> => {
  const { queryMatches: matches, setQueryMatches } = useAppStore.getState();
  const { folder, phrase, nextPageToken } = matches;
  if (!folder || matches.loading || nextPageToken === null) return;

  const isCurrent = (): boolean => {
    const latest = useAppStore.getState().queryMatches;
    return latest.folder === folder && latest.phrase === phrase;
  };

  setQueryMatches({ ...matches, loading: true });
  try {
    const { items, cursor } = await fetchMatches(folder, phrase, nextPageToken);
    if (!isCurrent()) return;
    const merged = appendPage({ emails: useAppStore.getState().queryMatches.emails, nextPageToken }, { emails: items, nextPageToken: cursor });
    setQueryMatches({ folder, phrase, emails: merged.emails, nextPageToken: merged.nextPageToken, loading: false });
  } catch (error) {
    toastError(error, 'Could not load more results');
    if (isCurrent()) setQueryMatches({ ...useAppStore.getState().queryMatches, loading: false });
  }
};
