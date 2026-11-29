import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { messageOf } from '@/lib/error-message';
import type { Plan } from '../plan';

type PlanDialogProps = {
  plan: Plan | null;
  onClose: () => void;
};

const describeFailure = (error: unknown): string => messageOf(error, 'That action failed. Try again.');

export function PlanDialog({ plan, onClose }: PlanDialogProps) {
  return (
    <ConfirmDialog
      open={plan !== null}
      onOpenChange={(open) => !open && onClose()}
      title={plan?.title}
      description={plan?.lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
      confirmLabel={plan?.confirmLabel ?? ''}
      destructive={plan?.destructive}
      onConfirm={async () => {
        await plan?.run();
      }}
      describeError={describeFailure}
    />
  );
}
