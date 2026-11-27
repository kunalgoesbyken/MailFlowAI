import { Tag } from 'lucide-react';
import { toast } from 'sonner';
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
      toast.error(error instanceof Error ? error.message : 'Failed to change category');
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
            'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs',
            category
              ? 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
              : 'text-neutral-400 opacity-0 hover:text-neutral-600 focus-visible:opacity-100 group-hover:opacity-100'
          )}
        >
          <Tag className="h-3 w-3" />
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
