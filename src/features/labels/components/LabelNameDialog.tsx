import { useState, type ReactNode } from 'react';
import { messageOf } from '@/lib/error-message';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';

type LabelNameDialogProps = {
  open: boolean;
  title: string;
  description: ReactNode;
  initialName?: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
};

const MAX_NAME_CHARS = 225;

function LabelNameForm({ title, description, initialName = '', submitLabel, onSubmit, onClose }: Omit<LabelNameDialogProps, 'open'>) {
  const [name, setName] = useState(initialName);

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={description}
      confirmLabel={submitLabel}
      busyLabel="Saving..."
      confirmDisabled={!name.trim()}
      onConfirm={() => onSubmit(name)}
      describeError={(error) => messageOf(error, 'That did not work')}
    >
      <Input
        autoFocus
        value={name}
        maxLength={MAX_NAME_CHARS}
        onChange={(event) => setName(event.target.value)}
        aria-label="Label name"
        placeholder="Label name, use / to nest"
      />
    </ConfirmDialog>
  );
}

export function LabelNameDialog({ open, ...props }: LabelNameDialogProps) {
  return open ? <LabelNameForm {...props} /> : null;
}
