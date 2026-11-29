import { messageOf } from '@/lib/error-message';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { deleteLabel } from '../actions';
import { childLabelsOf, useLabelsStore, type MailLabel } from '../store';

type DeleteLabelDialogProps = {
  label: MailLabel | null;
  onClose: () => void;
};

export function DeleteLabelDialog({ label, onClose }: DeleteLabelDialogProps) {
  const labels = useLabelsStore((state) => state.labels);
  const children = label ? childLabelsOf(labels, label) : [];

  const confirm = async (): Promise<void> => {
    if (label) await deleteLabel(label);
  };

  return (
    <ConfirmDialog
      open={label !== null}
      onOpenChange={(open) => !open && onClose()}
      title={<>Delete label &ldquo;{label?.name}&rdquo;?</>}
      description={
        <>
          Gmail removes this label from every message that has it. No mail is deleted: the messages stay in your
          mailbox with their other labels.
          {children.length > 0 && ` Nested labels such as "${children[0].name}" are kept.`}
        </>
      }
      confirmLabel="Delete label"
      busyLabel="Deleting..."
      destructive
      onConfirm={confirm}
      describeError={(error) => messageOf(error, 'Could not delete the label')}
    />
  );
}
