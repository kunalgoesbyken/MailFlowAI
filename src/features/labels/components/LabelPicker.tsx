import { useEffect, useState } from 'react';
import { Minus, Plus, Tag } from 'lucide-react';
import type { Email } from '@/types/email';
import { toastError } from '@/lib/error-message';
import { plural } from '@/lib/plural';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { IconButton } from '@/components/ui/icon-button';
import { toggleLabel, type Revert } from '@/features/bulk/ops';
import { showUndoToast } from '@/features/bulk/undo';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { addLabel, createLabel } from '../actions';
import { isEditableLabel, useLabelsStore, type MailLabel } from '../store';
import { LabelNameDialog } from './LabelNameDialog';

type LabelPickerProps = {
  emails: Email[];
  disabled?: boolean;
};

export function LabelPicker({ emails, disabled }: LabelPickerProps) {
  const labels = useLabelsStore((state) => state.labels);
  const status = useLabelsStore((state) => state.status);
  const load = useLabelsStore((state) => state.load);
  const { multiLabel } = useProviderCapabilities();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open && useLabelsStore.getState().status !== 'loading') void load();
  }, [open, load]);

  const editable = labels.filter(isEditableLabel);
  const messages = plural(emails.length, 'message');
  const sharedFolder = editable.find((label) => emails.every((email) => email.labels.includes(label.id)));

  const report = (done: Promise<Revert>, success: string): void => {
    done
      .then((revert) => showUndoToast(success, revert))
      .catch((error: unknown) => toastError(error, 'Could not change labels'));
  };

  const toggle = (label: MailLabel): void => {
    const removing = emails.every((email) => email.labels.includes(label.id));
    report(
      toggleLabel(emails, label.id),
      removing ? `Removed "${label.name}" from ${messages}` : `Labelled ${messages} "${label.name}"`
    );
  };

  const moveTo = (label: MailLabel): void => {
    if (label.id === sharedFolder?.id) return;
    report(addLabel(emails, label.id), `Moved ${messages} to "${label.name}"`);
  };

  const chooseFolder = (labelId: string): void => {
    const label = editable.find(({ id }) => id === labelId);
    if (label) moveTo(label);
  };

  const createAndApply = async (name: string): Promise<void> => {
    const label = await createLabel(name);
    if (multiLabel) toggle(label);
    else moveTo(label);
  };

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <IconButton icon={Tag} label="Labels" disabled={disabled || emails.length === 0} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" collisionPadding={8} className="max-h-80 w-56 overflow-y-auto">
          <DropdownMenuLabel>{multiLabel ? 'Labels' : 'Move to folder'}</DropdownMenuLabel>
          {status === 'loading' && labels.length === 0 && <p className="px-2 py-1.5 text-sm text-ink-muted">Loading labels...</p>}
          {status === 'error' && <p className="px-2 py-1.5 text-sm text-error">Could not load labels</p>}
          {status === 'ready' && editable.length === 0 && <p className="px-2 py-1.5 text-sm text-ink-muted">No labels yet</p>}
          {multiLabel ? (
            editable.map((label) => {
              const count = emails.filter((email) => email.labels.includes(label.id)).length;
              const partial = count > 0 && count < emails.length;
              return (
                <DropdownMenuCheckboxItem
                  key={label.id}
                  checked={count > 0 && !partial}
                  onSelect={(event) => event.preventDefault()}
                  onCheckedChange={() => toggle(label)}
                >
                  {partial && <Minus aria-hidden className="absolute left-2 size-3.5" />}
                  <span className="truncate">{label.name}</span>
                  {partial && <span className="sr-only"> (on some selected messages)</span>}
                </DropdownMenuCheckboxItem>
              );
            })
          ) : (
            <DropdownMenuRadioGroup value={sharedFolder?.id ?? ''} onValueChange={chooseFolder}>
              {editable.map((label) => (
                <DropdownMenuRadioItem key={label.id} value={label.id}>
                  <span className="truncate">{label.name}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreating(true)}>
            <Plus className="size-4" />
            New label
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <LabelNameDialog
        open={creating}
        title="New label"
        description={multiLabel ? `Creates the label and adds it to ${messages}.` : `Creates the folder and moves ${messages} into it.`}
        submitLabel={multiLabel ? 'Create and apply' : 'Create and move'}
        onSubmit={createAndApply}
        onClose={() => setCreating(false)}
      />
    </>
  );
}
