import { useEffect } from 'react';
import { useAppStore } from '@/store';
import { appendPage } from '@/store/folder-pages';
import { getMailProvider } from '@/features/flow/mail-service';
import { EMPTY_FILTERS } from '@/services/mail/search/empty-filters';
import { isFolder, type Folder } from '@/types/email';

const MATCH_LIMIT = 50;
const PHRASE_QUOTES = /"/g;

const toPhrase = (query: string | undefined): string => (query ?? '').replace(PHRASE_QUOTES, ' ').trim();

const pullMatches = async (folder: Folder, phrase: string, isCurrent: () => boolean): Promise<void> => {
  const { reader } = await getMailProvider();
  const { items } = await reader.search({ ...EMPTY_FILTERS, folder, words: [phrase] }, { limit: MATCH_LIMIT });
  if (!isCurrent()) return;
  const state = useAppStore.getState();
  const loaded = { emails: state.emails[folder], nextPageToken: null };
  state.setEmails(folder, appendPage(loaded, { emails: items, nextPageToken: null }).emails);
};

export function useFolderMatches(): void {
  const folder = useAppStore((state) => (!state.search.isSearchMode && isFolder(state.currentView) ? state.currentView : null));
  const phrase = useAppStore((state) => (folder ? toPhrase(state.filters[folder].query) : ''));
  const hasUnloadedPages = useAppStore((state) => folder !== null && state.pagination[folder].nextPageToken !== null);
  const account = useAppStore((state) => state.user?.emailAddress);

  useEffect(() => {
    if (!folder || !phrase || !hasUnloadedPages) return;
    let current = true;
    const isCurrent = (): boolean => current && useAppStore.getState().user?.emailAddress === account;
    pullMatches(folder, phrase, isCurrent).catch(() => undefined);
    return () => {
      current = false;
    };
  }, [folder, phrase, hasUnloadedPages, account]);
}
