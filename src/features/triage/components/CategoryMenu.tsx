import { Tag } from 'lucide-react';
import { toastError } from '@/lib/error-message';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TRIAGE_CATEGORIES, TRIAGE_META, isTriageCategory } from '../categories';
import { categoryOf } from '../selectors';
import { assignCategory } from '../session';
import { useTriageStore } from '../store';

type CategoryMenuProps = {
  emailId: string;
  labels: string[];
};

const keepInsideMenu = (event: React.SyntheticEvent): void => event.stopPropagation();

export function CategoryMenu({ emailId, labels }: CategoryMenuProps) {
  const currentView = useAppStore((state) => state.currentView);
  const mode = useTriageStore((state) => state.mode);
  const labelIndex = useTriageStore((state) => state.labelIndex);

  if (currentView !== 'inbox' || mode === 'unset') return null;

  const category = categoryOf(labels, labelIndex);

  const choose = async (value: string): Promise<void> => {
    if (!isTriageCategory(value) || value === category) return;
    try {
      await assignCategory([emailId], value);
    } catch (error) {
      toastError(error, 'Failed to change category');
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={category ? `Category: ${TRIAGE_META[category].labelName}. Change category` : 'Set category'}
          onClick={keepInsideMenu}
          onKeyDown={keepInsideMenu}
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs',
            category
              ? 'bg-chip text-ink-muted hover:bg-chip-hover'
              : 'text-ink-muted opacity-0 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100'
          )}
        >
          <Tag className="size-3" />
          {category && TRIAGE_META[category].badgeName}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={keepInsideMenu} onKeyDown={keepInsideMenu}>
        <DropdownMenuLabel>Move to category</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={category ?? ''} onValueChange={choose}>
          {TRIAGE_CATEGORIES.map((value) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {TRIAGE_META[value].labelName}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
