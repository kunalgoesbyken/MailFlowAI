import { useCallback } from 'react';
import { useAppStore } from '@/store';
import { AiSearchInput } from '@/features/search/components/AiSearchInput';
import { AiSearchToggle, useAiSearchMode } from '@/features/search/components/AiSearchToggle';
import { useFolderMatches } from '@/features/search/useFolderMatches';
import { useCurrentFilters } from '../list/useVisibleEmails';
import { SearchInput } from './SearchInput';
import { UnreadFilterButton } from './UnreadFilterButton';
import { AdvancedFilterPopover } from './AdvancedFilterPopover';
import { SortButton } from './SortButton';

export function FilterBar() {
  const filters = useCurrentFilters();
  const setFilters = useAppStore((state) => state.setFilters);
  const sortOrder = useAppStore((state) => state.sortOrder);
  const setSortOrder = useAppStore((state) => state.setSortOrder);
  const aiSearch = useAiSearchMode();
  useFolderMatches();
  const toggleUnread = useCallback(() => {
    setFilters({ ...filters, isUnread: filters.isUnread ? undefined : true });
  }, [filters, setFilters]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {aiSearch ? <AiSearchInput /> : <SearchInput filters={filters} onFiltersChange={setFilters} />}
      <AiSearchToggle />
      <UnreadFilterButton isUnread={filters.isUnread} onToggle={toggleUnread} />
      <AdvancedFilterPopover filters={filters} onFiltersChange={setFilters} />
      <SortButton sortOrder={sortOrder} onSortChange={setSortOrder} />
    </div>
  );
}
