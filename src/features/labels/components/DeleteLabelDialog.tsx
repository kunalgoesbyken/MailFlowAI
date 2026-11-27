import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { deleteLabel } from '../actions';
import { childLabelsOf, useLabelsStore, type MailLabel } from '../store';

type DeleteLabelDialogProps = {
  label: MailLabel | null;
  onClose: () => void;
};

export function DeleteLabelDialog({ label, onClose }: DeleteLabelDialogProps) {
  const labels = useLabelsStore((state) => state.labels);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const children = label ? childLabelsOf(labels, label) : [];

  const close = (): void => {
    setError(null);
    onClose();
  };

  const confirm = async (): Promise<void> => {
    if (!label) return;
    setBusy(true);
    setError(null);
    try {
      await deleteLabel(label);
      close();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not delete the label');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={label !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete label &ldquo;{label?.name}&rdquo;?</DialogTitle>
          <DialogDescription>
            Gmail removes this label from every message that has it. No mail is deleted: the messages stay in your
            mailbox with their other labels.
            {children.length > 0 && ` Nested labels such as "${children[0].name}" are kept.`}
          </DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={confirm} disabled={busy}>
            {busy ? 'Deleting...' : 'Delete label'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
