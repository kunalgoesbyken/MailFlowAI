import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Plan } from '../useCleanup';

type PlanDialogProps = {
  plan: Plan | null;
  busy: boolean;
  onClose: () => void;
};

export function PlanDialog({ plan, busy, onClose }: PlanDialogProps) {
  const confirm = async () => {
    if (!plan) return;
    onClose();
    await plan.run();
  };

  return (
    <Dialog open={plan !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{plan?.title}</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-1">
              {plan?.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant={plan?.destructive ? 'destructive' : 'default'} onClick={confirm} disabled={busy}>
            {plan?.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
