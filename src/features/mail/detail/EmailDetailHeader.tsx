import { ArrowLeft, Archive, Clock, Forward, Mail, Reply, Star, Trash2 } from 'lucide-react';
import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import { ThreadParticipantsRow } from './ThreadParticipantsRow';
import { cn } from '@/lib/utils';
import { requestSnooze } from '@/features/flow/selection';
import { LabelPicker } from '@/features/labels/components/LabelPicker';
import { LabelChips } from '@/features/labels/components/LabelChips';

interface EmailDetailHeaderProps {
  email: Email;
  displayEmails: Email[];
  onBack: () => void;
  onReply: (emailId: string) => void;
  onForward: (emailId: string) => void;
  onStar: (emailId: string) => void;
  onArchive: (emailId: string) => void;
  onDelete: (emailId: string) => void;
  onMarkUnread: (emailId: string) => void;
}

export function EmailDetailHeader({
  email,
  displayEmails,
  onBack,
  onReply,
  onForward,
  onStar,
  onArchive,
  onDelete,
  onMarkUnread,
}: EmailDetailHeaderProps) {
  const isStarred = email.labels.includes('STARRED');

  return (
    <header className="shrink-0 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
      <div className="mb-2 flex flex-wrap items-center gap-1">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft />
          Back
        </Button>
        <div className="ml-auto flex flex-wrap justify-end gap-0.5">
          <Button variant="ghost" size="icon" title="Reply (r)" aria-label="Reply" onClick={() => onReply(email.id)}>
            <Reply />
          </Button>
          <Button variant="ghost" size="icon" title="Forward (f)" aria-label="Forward" onClick={() => onForward(email.id)}>
            <Forward />
          </Button>
          <Button variant="ghost" size="icon" title="Star (s)" aria-label={isStarred ? 'Unstar' : 'Star'} aria-pressed={isStarred} onClick={() => onStar(email.id)}>
            <Star className={cn(isStarred && 'fill-warning text-warning')} />
          </Button>
          <Button variant="ghost" size="icon" title="Archive (e)" aria-label="Archive" onClick={() => onArchive(email.id)}>
            <Archive />
          </Button>
          <Button variant="ghost" size="icon" title="Snooze (h)" aria-label="Snooze" onClick={() => requestSnooze(email.id)}>
            <Clock />
          </Button>
          <LabelPicker emails={[email]} />
          <Button variant="ghost" size="icon" title="Mark unread (u)" aria-label="Mark unread" onClick={() => onMarkUnread(email.id)}>
            <Mail />
          </Button>
          <Button variant="ghost" size="icon" title="Delete (#)" aria-label="Delete" onClick={() => onDelete(email.id)}>
            <Trash2 />
          </Button>
        </div>
      </div>

      <h1 dir="auto" className="text-lg font-semibold [overflow-wrap:anywhere]">{email.subject || '(no subject)'}</h1>
      <LabelChips email={email} />
      {displayEmails.length > 1 && <ThreadParticipantsRow messages={displayEmails} />}
    </header>
  );
}
