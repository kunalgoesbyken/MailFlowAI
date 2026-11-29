import { SlidersHorizontal } from 'lucide-react';
import type { FilterState } from '@/types/email';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SenderFilter } from './SenderFilter';
import { DateRangeFilter } from './DateRangeFilter';
import { useFilterText } from './useFilterText';

type AdvancedFilterPopoverProps = {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
};

export function AdvancedFilterPopover({ filters, onFiltersChange }: AdvancedFilterPopoverProps) {
  const sender = useFilterText(filters, onFiltersChange, 'sender');

  const setDates = (dateFrom?: Date, dateTo?: Date) => onFiltersChange({ ...filters, dateFrom, dateTo });

  const clearAll = () => {
    sender.discard();
    onFiltersChange({});
  };

  const activeCount = [filters.sender, filters.dateFrom || filters.dateTo].filter(Boolean).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" aria-label={activeCount > 0 ? `Filters, ${activeCount} active` : 'Filters'}>
          <SlidersHorizontal />
          {activeCount > 0 && <span aria-hidden className="text-xs">{activeCount}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex w-80 flex-col gap-4" align="end">
        <SenderFilter value={sender.value} onChange={sender.change} />
        <DateRangeFilter filters={filters} onDateChange={setDates} />
        <button
          onClick={clearAll}
          type="button"
          className="self-start text-xs text-neutral-500 hover:text-neutral-900 pointer-coarse:min-h-11 dark:hover:text-neutral-200"
        >
          Clear all filters
        </button>
      </PopoverContent>
    </Popover>
  );
}
