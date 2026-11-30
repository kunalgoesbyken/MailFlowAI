import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { plural } from '@/lib/plural';
import { senderLabel } from '@/lib/sender';
import { AGENT_LIMITS } from '../limits';
import type { ProposalStatus } from '../store';
import type { Proposal } from '../proposals';

type ProposalCardProps = {
  proposal: Proposal;
  status: ProposalStatus;
  onApprove: () => void;
  onCancel: () => void;
};

const OUTCOME: Record<Exclude<ProposalStatus, 'pending'>, string> = {
  applying: 'Applying...',
  approved: 'Approved',
  cancelled: 'Cancelled',
  failed: 'Could not apply this change',
};

export function ProposalCard({ proposal, status, onApprove, onCancel }: ProposalCardProps) {
  const shown = proposal.emails.slice(0, AGENT_LIMITS.previewRows);
  const hidden = proposal.emails.length - shown.length;
  const isPending = status === 'pending';

  return (
    <Card role="group" aria-label={proposal.title} className="space-y-2 p-3">
      <p className="text-sm font-medium">{proposal.title}</p>
      <ul className="space-y-1 text-xs text-ink-muted">
        {shown.map((email) => (
          <li key={email.id} dir="auto" className="truncate">
            <span className="text-ink">{senderLabel(email.from)}</span> {email.subject}
          </li>
        ))}
        {hidden > 0 && <li>and {plural(hidden, 'more email')}</li>}
      </ul>
      {isPending ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={onApprove}>
            Approve
          </Button>
          <Button size="sm" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      ) : (
        <p role="status" className="text-xs text-ink-muted">
          {OUTCOME[status]}
        </p>
      )}
    </Card>
  );
}
