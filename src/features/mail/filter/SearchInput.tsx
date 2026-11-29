import { X, Search } from 'lucide-react';
import type { FilterState } from '@/types/email';
import { Input } from '@/components/ui/input';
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
    <div className="relative min-w-40 flex-1">
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
      <Input
        id={SEARCH_INPUT_ID}
        type="text"
        value={query.value}
        onChange={(event) => query.change(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && event.currentTarget.blur()}
        placeholder="Search mail ( / )"
        aria-label="Search mail"
        className="pl-9 pr-9"
      />
      {query.value && (
        <button
          onClick={clear}
          type="button"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 pointer-coarse:p-2.5 text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
