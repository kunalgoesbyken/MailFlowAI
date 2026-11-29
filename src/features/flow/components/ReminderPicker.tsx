import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip } from '@/components/ui/tooltip';
import { pluralForm } from '@/lib/plural';
import { useFlowStore } from '../flow-store';
import { REMINDER_DAY_OPTIONS } from '../reminders';

const NO_REMINDER = 'none';

const OPTIONS = [
  { value: NO_REMINDER, label: 'No reminder' },
  ...REMINDER_DAY_OPTIONS.map((days) => ({
    value: String(days),
    label: `Remind if no reply in ${days} ${pluralForm(days, 'day')}`,
  })),
];

export function ReminderPicker() {
  const remindInDays = useFlowStore((state) => state.remindInDays);
  const setRemindInDays = useFlowStore((state) => state.setRemindInDays);
  const value = remindInDays === null ? NO_REMINDER : String(remindInDays);
  const current = OPTIONS.find((option) => option.value === value) ?? OPTIONS[0];

  return (
    <DropdownMenu>
      <Tooltip label="Reminders are kept in this browser, backed up in your Gmail, and checked while MailFlow is open">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" aria-label={`Remind me if no reply: ${current.label}`} className="max-w-44 text-ink-muted">
            <span className="truncate">{current.label}</span>
            <ChevronDown aria-hidden className="size-4 shrink-0" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="start" side="top">
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => setRemindInDays(next === NO_REMINDER ? null : Number(next))}>
          {OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
