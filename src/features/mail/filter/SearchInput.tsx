import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FilterState } from '@/types/email';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { SEARCH_FIELD_CLASS } from './SearchPill';
import { useFilterText } from './useFilterText';

export const SEARCH_INPUT_ID = 'search-input';

export const focusSearch = (): void => document.getElementById(SEARCH_INPUT_ID)?.focus();

type SearchInputProps = {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
};

export function SearchInput({ filters, onFiltersChange }: SearchInputProps) {
  const query = useFilterText(filters, onFiltersChange, 'query');

  const clear = () => {
    query.discard();
    onFiltersChange({ ...filters, query: undefined });
  };

  return (
    <div className="relative flex min-w-0 flex-1 items-center self-stretch">
      <Search aria-hidden className="mx-3 size-5 shrink-0 text-ink-muted max-md:hidden" />
      <Input
        id={SEARCH_INPUT_ID}
        type="text"
        value={query.value}
        onChange={(event) => query.change(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && event.currentTarget.blur()}
        placeholder="Search mail ( / )"
        aria-label="Search mail"
        className={cn(SEARCH_FIELD_CLASS, 'min-w-0', query.value && 'pr-10')}
      />
      {query.value && (
        <IconButton type="button" icon={X} label="Clear search" onClick={clear} className="absolute right-0 size-8 pointer-coarse:size-11" />
      )}
    </div>
  );
}
