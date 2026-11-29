import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FilterState } from '@/types/email';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SEARCH_FIELD_CLASS } from './SearchPill';
import { useFilterText } from './useFilterText';

export const SEARCH_INPUT_ID = 'search-input';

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
      <Search aria-hidden className="mx-3 size-5 shrink-0 text-neutral-600 max-md:hidden dark:text-neutral-500" />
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
        <Button type="button" variant="ghost" size="icon" onClick={clear} aria-label="Clear search" className="absolute right-0 size-8 pointer-coarse:size-11">
          <X aria-hidden />
        </Button>
      )}
    </div>
  );
}
