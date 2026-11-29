import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { executeBulkAction } from '../actions';
import { useConfirmAction } from '../confirm-action';

export function ConfirmBulkAction() {
  const pending = useConfirmAction((state) => state.pending);
  const clear = useConfirmAction((state) => state.clear);
  const confirmation = pending?.action.confirm;

  const confirm = async (): Promise<void> => {
    if (pending) await executeBulkAction(pending.action, pending.emails);
  };

  return (
    <ConfirmDialog
      open={pending !== null}
      onOpenChange={(open) => !open && clear()}
      title={confirmation && pending ? confirmation.title(pending.emails.length) : ''}
      description={confirmation?.description}
      confirmLabel={pending?.action.label ?? ''}
      busyLabel="Working..."
      destructive
      onConfirm={confirm}
      describeError={() => 'That did not work'}
    />
  );
}
