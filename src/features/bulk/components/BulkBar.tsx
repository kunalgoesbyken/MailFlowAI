import { useMemo, useState } from 'react';
import { Archive, Mail, MailOpen, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import { LabelPicker } from '@/features/labels/components/LabelPicker';
import { useMultiSelect } from '../multi-select';
import { archiveEmails, setRead, trashEmails } from '../ops';

const messageCount = (count: number): string => (count === 1 ? '1 message' : `${count} messages`);

type BulkAction = {
  label: string;
  icon: typeof Archive;
  run: (emails: Email[]) => Promise<void>;
  done: (count: number) => string;
  clears: boolean;
};

const ACTIONS: BulkAction[] = [
  { label: 'Archive', icon: Archive, run: archiveEmails, done: (count) => `Archived ${messageCount(count)}`, clears: true },
  { label: 'Mark as read', icon: MailOpen, run: (emails) => setRead(emails, true), done: (count) => `Marked ${messageCount(count)} as read`, clears: false },
  { label: 'Mark as unread', icon: Mail, run: (emails) => setRead(emails, false), done: (count) => `Marked ${messageCount(count)} as unread`, clears: false },
  { label: 'Move to trash', icon: Trash2, run: trashEmails, done: (count) => `Moved ${messageCount(count)} to trash`, clears: true },
];

export function BulkBar({ emails }: { emails: Email[] }) {
  const ids = useMultiSelect((state) => state.ids);
  const setMany = useMultiSelect((state) => state.setMany);
  const clear = useMultiSelect((state) => state.clear);
  const [busy, setBusy] = useState(false);

  const selected = useMemo(() => emails.filter((email) => ids.has(email.id)), [emails, ids]);
  if (selected.length === 0) return null;

  const allSelected = selected.length === emails.length;

  const run = async (action: BulkAction): Promise<void> => {
    setBusy(true);
    try {
      await action.run(selected);
      toast.success(action.done(selected.length));
      if (action.clears) setMany(selected.map((email) => email.id), false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `${action.label} failed`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="toolbar"
      aria-label="Selected messages"
      className="sticky top-0 z-10 flex items-center gap-1 border-b border-neutral-200 bg-white px-4 py-1.5 dark:border-neutral-800 dark:bg-neutral-950"
    >
      <input
        type="checkbox"
        checked={allSelected}
        ref={(input) => {
          if (input) input.indeterminate = !allSelected;
        }}
        onChange={() => setMany(emails.map((email) => email.id), !allSelected)}
        aria-label={allSelected ? 'Deselect all messages' : 'Select all loaded messages'}
        className="h-4 w-4 cursor-pointer accent-neutral-800 dark:accent-neutral-200"
      />
      <span className="ml-2 mr-auto text-sm tabular-nums" aria-live="polite">
        {messageCount(selected.length)} selected
      </span>
      {ACTIONS.map((action) => (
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
