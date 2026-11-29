import type { ReactNode } from 'react';
import { useAppStore } from '@/store';
import { AiSearchInput } from '@/features/search/components/AiSearchInput';
import { AiSearchToggle, useAiSearchMode } from '@/features/search/components/AiSearchToggle';
import { useFolderMatches } from '@/features/search/useFolderMatches';
import { useCurrentFilters } from '../list/useVisibleEmails';
import { SearchInput } from './SearchInput';
import { AdvancedFilterPopover } from './AdvancedFilterPopover';
import { SearchPill } from './SearchPill';

export function FilterBar({ leading }: { leading?: ReactNode }) {
  const filters = useCurrentFilters();
  const setFilters = useAppStore((state) => state.setFilters);
  const aiSearch = useAiSearchMode();
  useFolderMatches();

  return (
    <SearchPill>
      {leading}
      {aiSearch ? <AiSearchInput /> : <SearchInput filters={filters} onFiltersChange={setFilters} />}
      <AiSearchToggle />
      <AdvancedFilterPopover filters={filters} onFiltersChange={setFilters} />
    </SearchPill>
  );
}
