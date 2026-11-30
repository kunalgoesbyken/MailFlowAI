import { useEffect, useMemo, useRef, useState } from 'react';
import { debounce } from '@/lib/utils';
import type { FilterState } from '@/types/email';

const FILTER_INPUT_DEBOUNCE_MS = 250;

type TextFilterKey = 'query' | 'sender';

export type FilterText = {
  value: string;
  change: (value: string) => void;
  discard: () => void;
};

export function useFilterText(filters: FilterState, onFiltersChange: (filters: FilterState) => void, key: TextFilterKey): FilterText {
  const saved = filters[key] ?? '';
  const [value, setValue] = useState(saved);
  const filtersRef = useRef(filters);

  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  useEffect(() => {
    setValue(saved);
  }, [saved]);

  const commit = useMemo(() => debounce(onFiltersChange, FILTER_INPUT_DEBOUNCE_MS), [onFiltersChange]);

  useEffect(() => () => commit.cancel(), [commit]);

  const change = (next: string) => {
    setValue(next);
    commit({ ...filtersRef.current, [key]: next || undefined });
  };

  const discard = () => {
    commit.cancel();
    setValue('');
  };

  return { value, change, discard };
}
