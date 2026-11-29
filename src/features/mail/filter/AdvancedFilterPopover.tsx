import { SlidersHorizontal } from 'lucide-react';
import { useAppStore } from '@/store';
import type { FilterState } from '@/types/email';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SenderFilter } from './SenderFilter';
import { DateRangeFilter } from './DateRangeFilter';
import { SortButton } from './SortButton';
import { UnreadFilterButton } from './UnreadFilterButton';
import { useFilterText } from './useFilterText';

type AdvancedFilterPopoverProps = {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
};

export function AdvancedFilterPopover({ filters, onFiltersChange }: AdvancedFilterPopoverProps) {
  const sender = useFilterText(filters, onFiltersChange, 'sender');
  const sortOrder = useAppStore((state) => state.sortOrder);
  const setSortOrder = useAppStore((state) => state.setSortOrder);

  const toggleUnread = () => onFiltersChange({ ...filters, isUnread: filters.isUnread ? undefined : true });

  const setDates = (dateFrom?: Date, dateTo?: Date) => onFiltersChange({ ...filters, dateFrom, dateTo });

  const clearAll = () => {
    sender.discard();
    onFiltersChange({});
  };

  const activeCount = [filters.sender, filters.dateFrom || filters.dateTo].filter(Boolean).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={activeCount > 0 ? `Filters, ${activeCount} active` : 'Filters'}>
          <SlidersHorizontal aria-hidden />
          {activeCount > 0 && <span aria-hidden className="text-xs">{activeCount}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex w-80 flex-col gap-4" align="end">
        <div className="flex items-center gap-2">
          <UnreadFilterButton isUnread={filters.isUnread} onToggle={toggleUnread} />
          <SortButton sortOrder={sortOrder} onSortChange={setSortOrder} />
        </div>
        <SenderFilter value={sender.value} onChange={sender.change} />
        <DateRangeFilter filters={filters} onDateChange={setDates} />
        <button
          onClick={clearAll}
          type="button"
          className="self-start text-xs text-neutral-600 hover:text-neutral-900 pointer-coarse:min-h-11 dark:text-neutral-500 dark:hover:text-neutral-200"
        >
          Clear all filters
        </button>
      </PopoverContent>
    </Popover>
  );
}
