import { useState, type FormEvent } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type LabelNameDialogProps = {
  open: boolean;
  title: string;
  description: string;
  initialName?: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
};

const MAX_NAME_CHARS = 225;

function LabelNameForm({ title, description, initialName = '', submitLabel, onSubmit, onClose }: Omit<LabelNameDialogProps, 'open'>) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(name);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'That did not work');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <Input
        autoFocus
        value={name}
        maxLength={MAX_NAME_CHARS}
        onChange={(event) => setName(event.target.value)}
        aria-label="Label name"
        aria-invalid={error ? true : undefined}
        placeholder="Label name, use / to nest"
      />
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || !name.trim()}>
          {busy ? 'Saving...' : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function LabelNameDialog({ open, onClose, ...props }: LabelNameDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>{open && <LabelNameForm {...props} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}
