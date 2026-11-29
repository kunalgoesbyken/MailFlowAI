import { useMemo } from 'react';
import { useAppStore } from '@/store';
import type { Email, FilterState } from '@/types/email';
import { isFolder } from '@/types/email';
import { toPhrase } from '@/features/search/folder-matches';
import { useTriageFilter } from '@/features/triage/useTriageFilter';
import { filterEmails, sortEmails, withMatches } from './visible-emails';

const EMPTY_FILTERS: FilterState = {};

export const useCurrentFilters = (): FilterState =>
  useAppStore((state) => (isFolder(state.currentView) ? state.filters[state.currentView] : EMPTY_FILTERS));

export function useVisibleEmails(): Email[] {
  const view = useAppStore((state) => state.currentView);
  const emails = useAppStore((state) => state.emails);
  const matches = useAppStore((state) => state.queryMatches);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const searchResults = useAppStore((state) => state.search.results);
  const sortOrder = useAppStore((state) => state.sortOrder);
  const filters = useCurrentFilters();

  const listed = useMemo(() => {
    if (isSearchMode) return searchResults;
    if (!isFolder(view)) return [];
    const loaded = filterEmails(emails[view], filters);
    const isCurrentQuery = matches.folder === view && matches.phrase === toPhrase(filters.query);
    return isCurrentQuery ? withMatches(loaded, filterEmails(matches.emails, { ...filters, query: undefined })) : loaded;
  }, [isSearchMode, searchResults, view, emails, matches, filters]);

  const tabbed = useTriageFilter(listed, view === 'inbox' && !isSearchMode);

  return useMemo(() => sortEmails(tabbed, sortOrder), [tabbed, sortOrder]);
}
