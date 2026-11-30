import { useState } from 'react';
import { X } from 'lucide-react';
import type { Email } from '@/types/email';
import { IconButton } from '@/components/ui/icon-button';
import { LabelPicker } from '@/features/labels/components/LabelPicker';
import { kindOf } from '@/features/mail/email-state';
import { bulkActionsFor, performBulkAction, type BulkAction } from '../actions';
import { useMultiSelect } from '../multi-select';

export function BulkActions({ selected }: { selected: Email[] }) {
  const clear = useMultiSelect((state) => state.clear);
  const [busy, setBusy] = useState(false);
  const actions = bulkActionsFor(selected);
  const canLabel = selected.every((email) => kindOf(email) === 'normal');

  const run = async (action: BulkAction): Promise<void> => {
    setBusy(true);
    await performBulkAction(action, selected);
    setBusy(false);
  };

  return (
    <div className="flex min-w-0 items-center overflow-x-auto">
      {actions.map((action) => (
        <IconButton key={action.label} icon={action.icon} label={action.label} disabled={busy} onClick={() => void run(action)} />
      ))}
      {canLabel && <LabelPicker emails={selected} disabled={busy} />}
      <IconButton icon={X} label="Clear selection" onClick={clear} />
    </div>
  );
}
