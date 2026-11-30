import { useEffect } from 'react';
import { useAppStore } from '@/store';
import { isFolder } from '@/types/email';
import { loadFirstMatches, toPhrase } from './folder-matches';

export function useFolderMatches(): void {
  const folder = useAppStore((state) => (!state.search.isSearchMode && isFolder(state.currentView) ? state.currentView : null));
  const phrase = useAppStore((state) => (folder ? toPhrase(state.filters[folder].query) : ''));
  const hasUnloadedPages = useAppStore((state) => folder !== null && state.pagination[folder].nextPageToken !== null);
  const account = useAppStore((state) => state.user?.emailAddress);

  useEffect(() => {
    const { clearQueryMatches } = useAppStore.getState();
    if (!folder || !phrase || !hasUnloadedPages) {
      clearQueryMatches();
      return;
    }
    let current = true;
    const isCurrent = (): boolean => current && useAppStore.getState().user?.emailAddress === account;
    loadFirstMatches(folder, phrase, isCurrent).catch(() => {
      if (isCurrent()) clearQueryMatches();
    });
    return () => {
      current = false;
    };
  }, [folder, phrase, hasUnloadedPages, account]);
}
