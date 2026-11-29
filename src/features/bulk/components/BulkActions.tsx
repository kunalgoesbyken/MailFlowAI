import { useState } from 'react';
import { X } from 'lucide-react';
import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import { LabelPicker } from '@/features/labels/components/LabelPicker';
import { BULK_ACTIONS, runBulkAction, type BulkAction } from '../actions';
import { useMultiSelect } from '../multi-select';

export function BulkActions({ selected }: { selected: Email[] }) {
  const setMany = useMultiSelect((state) => state.setMany);
  const clear = useMultiSelect((state) => state.clear);
  const [busy, setBusy] = useState(false);

  const run = async (action: BulkAction): Promise<void> => {
    setBusy(true);
    const done = await runBulkAction(action, selected);
    if (done && action.clears) setMany(selected.map((email) => email.id), false);
    setBusy(false);
  };

  return (
    <div className="flex min-w-0 items-center overflow-x-auto">
      {BULK_ACTIONS.map((action) => (
        <Button
          key={action.label}
          variant="ghost"
          size="icon"
          title={action.label}
          aria-label={action.label}
          disabled={busy}
          onClick={() => void run(action)}
        >
          <action.icon />
        </Button>
      ))}
      <LabelPicker emails={selected} disabled={busy} />
      <Button variant="ghost" size="icon" title="Clear selection" aria-label="Clear selection" onClick={clear}>
        <X />
      </Button>
    </div>
  );
}
