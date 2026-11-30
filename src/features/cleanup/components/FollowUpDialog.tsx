import { Button } from '@/components/ui/button';
import { plural, pluralForm } from '@/lib/plural';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { BulkActionKind } from '../actions';
import type { FollowUp } from '../store';
import type { Plan } from '../plan';

type FollowUpDialogProps = {
  followUp: FollowUp | null;
  count: number;
  busy: boolean;
  onClose: () => void;
  planFor: (kind: BulkActionKind, key: string) => Plan | null;
};

export function FollowUpDialog({ followUp, count, busy, onClose, planFor }: FollowUpDialogProps) {
  const run = async (kind: BulkActionKind) => {
    if (!followUp) return;
    const plan = planFor(kind, followUp.key);
    onClose();
    await plan?.run();
  };

  return (
    <Dialog open={followUp !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Unsubscribe request sent to {followUp?.name}</DialogTitle>
          <DialogDescription>
            {count > 0
              ? `${plural(count, 'message')} from this sender ${pluralForm(count, 'is', 'are')} still in your inbox. Clear them out too?`
              : 'No messages from this sender are left in your inbox.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            Keep them
          </Button>
          {count > 0 && (
            <>
              <Button variant="destructive" disabled={busy} onClick={() => run('trash')}>
                Move to trash
              </Button>
              <Button disabled={busy} onClick={() => run('archive')}>
                Archive
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
