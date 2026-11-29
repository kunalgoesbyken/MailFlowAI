import { ChevronDown } from 'lucide-react';
import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useMultiSelect } from '../multi-select';
import { SELECTION_RULES, type SelectionRule } from '../selection-rules';
import { SelectBox } from './SelectBox';

type SelectAllMenuProps = {
  emails: Email[];
  selectedCount: number;
};

const checkboxLabel = (selectedCount: number, allSelected: boolean): string => {
  if (selectedCount === 0) return 'Choose all loaded messages';
  return allSelected ? 'Deselect all messages' : 'Select all loaded messages';
};

export function SelectAllMenu({ emails, selectedCount }: SelectAllMenuProps) {
  const replace = useMultiSelect((state) => state.replace);
  const clear = useMultiSelect((state) => state.clear);
  const allSelected = emails.length > 0 && selectedCount === emails.length;

  const toggleAll = (): void => {
    if (allSelected) clear();
    else replace(emails.map((email) => email.id));
  };

  const applyRule = ({ matches }: SelectionRule): void => {
    const ids = emails.filter(matches).map((email) => email.id);
    if (ids.length === 0) clear();
    else replace(ids);
  };

  return (
    <div className="flex shrink-0 items-center">
      <SelectBox
        checked={allSelected}
        indeterminate={selectedCount > 0 && !allSelected}
        disabled={emails.length === 0}
        onChange={toggleAll}
        aria-label={checkboxLabel(selectedCount, allSelected)}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Selection options" className="w-6 max-sm:hidden">
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {SELECTION_RULES.map((rule) => (
            <DropdownMenuItem key={rule.label} onSelect={() => applyRule(rule)}>
              {rule.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
