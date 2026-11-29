import { useMemo } from 'react';
import { useAppStore } from '@/store';
import type { Email, FilterState } from '@/types/email';
import { isFolder } from '@/lib/folders';
import { useTriageFilter } from '@/features/triage/useTriageFilter';
import { filterEmails, sortEmails } from './visible-emails';

const EMPTY_FILTERS: FilterState = {};

export const useCurrentFilters = (): FilterState =>
  useAppStore((state) => (isFolder(state.currentView) ? state.filters[state.currentView] : EMPTY_FILTERS));

export function useVisibleEmails(): Email[] {
  const view = useAppStore((state) => state.currentView);
  const emails = useAppStore((state) => state.emails);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const searchResults = useAppStore((state) => state.search.results);
  const sortOrder = useAppStore((state) => state.sortOrder);
  const filters = useCurrentFilters();

  const listed = useMemo(() => {
    if (isSearchMode) return searchResults;
    return isFolder(view) ? filterEmails(emails[view], filters) : [];
  }, [isSearchMode, searchResults, view, emails, filters]);

  const tabbed = useTriageFilter(listed, view === 'inbox' && !isSearchMode);

  return useMemo(() => sortEmails(tabbed, sortOrder), [tabbed, sortOrder]);
}
