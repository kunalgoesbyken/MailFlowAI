import { useEffect } from 'react';
import { useAppStore } from '@/store';
import { appendPage } from '@/store/folder-pages';
import { getMailService } from '@/features/flow/mail-service';
import { isFolder, type Folder } from '@/types/email';

const MATCH_LIMIT = 50;
const FOLDER_QUERY: Record<Folder, string> = { inbox: 'in:inbox', sent: 'in:sent' };
const PHRASE_QUOTES = /"/g;

const toPhrase = (query: string | undefined): string => (query ?? '').replace(PHRASE_QUOTES, ' ').trim();

const pullMatches = async (folder: Folder, phrase: string, isCurrent: () => boolean): Promise<void> => {
  const gmail = await getMailService();
  const page = await gmail.searchEmails(`${FOLDER_QUERY[folder]} "${phrase}"`, MATCH_LIMIT);
  if (!isCurrent()) return;
  const state = useAppStore.getState();
  state.setEmails(folder, appendPage({ emails: state.emails[folder], nextPageToken: null }, page).emails);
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
