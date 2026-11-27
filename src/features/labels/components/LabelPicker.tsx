import { useEffect, useState } from 'react';
import { Minus, Plus, Tag } from 'lucide-react';
import { toast } from 'sonner';
import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toggleLabel } from '@/features/bulk/ops';
import { createLabel } from '../actions';
import { isEditableLabel, useLabelsStore, type MailLabel } from '../store';
import { LabelNameDialog } from './LabelNameDialog';

type LabelPickerProps = {
  emails: Email[];
  disabled?: boolean;
};

const messageCount = (count: number): string => (count === 1 ? '1 message' : `${count} messages`);

export function LabelPicker({ emails, disabled }: LabelPickerProps) {
  const labels = useLabelsStore((state) => state.labels);
  const status = useLabelsStore((state) => state.status);
  const load = useLabelsStore((state) => state.load);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open && useLabelsStore.getState().status !== 'loading') void load();
  }, [open, load]);

  const editable = labels.filter(isEditableLabel);

  const toggle = (label: MailLabel): void => {
    const removing = emails.every((email) => email.labels.includes(label.id));
    toggleLabel(emails, label.id)
      .then(() =>
        toast.success(
          removing ? `Removed "${label.name}" from ${messageCount(emails.length)}` : `Labelled ${messageCount(emails.length)} "${label.name}"`
        )
      )
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : 'Could not change labels'));
  };

  const createAndApply = async (name: string): Promise<void> => {
    const label = await createLabel(name);
    toggle(label);
  };

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" title="Labels" aria-label="Labels" disabled={disabled || emails.length === 0}>
            <Tag />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-80 w-56 overflow-y-auto">
          <DropdownMenuLabel>Labels</DropdownMenuLabel>
          {status === 'loading' && labels.length === 0 && <p className="px-2 py-1.5 text-sm text-neutral-500">Loading labels...</p>}
          {status === 'error' && <p className="px-2 py-1.5 text-sm text-red-600 dark:text-red-400">Could not load labels</p>}
          {status === 'ready' && editable.length === 0 && <p className="px-2 py-1.5 text-sm text-neutral-500">No labels yet</p>}
          {editable.map((label) => {
            const count = emails.filter((email) => email.labels.includes(label.id)).length;
            const partial = count > 0 && count < emails.length;
            return (
              <DropdownMenuCheckboxItem
                key={label.id}
                checked={count > 0 && !partial}
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={() => toggle(label)}
              >
                {partial && <Minus aria-hidden className="absolute left-2 h-3.5 w-3.5" />}
                <span className="truncate">{label.name}</span>
                {partial && <span className="sr-only"> (on some selected messages)</span>}
              </DropdownMenuCheckboxItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            New label
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <LabelNameDialog
        open={creating}
        title="New label"
        description={`Creates the label in Gmail and adds it to ${messageCount(emails.length)}.`}
        submitLabel="Create and apply"
        onSubmit={createAndApply}
        onClose={() => setCreating(false)}
      />
    </>
  );
}
