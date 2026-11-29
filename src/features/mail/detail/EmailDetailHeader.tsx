import { ArrowLeft, Archive, ChevronLeft, ChevronRight, Clock, Mail, Star, Trash2 } from 'lucide-react';
import type { Email } from '@/types/email';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { requestSnooze } from '@/features/flow/selection';
import { LabelPicker } from '@/features/labels/components/LabelPicker';
import { LabelChips } from '@/features/labels/components/LabelChips';
import { isStarred } from '../email-state';
import { useProviderCapabilities } from '../useProviderCapabilities';
import { useListPosition } from './useListPosition';
import { useOpenedThread } from './useOpenedThread';

type EmailDetailHeaderProps = {
  email: Email;
  onBack: () => void;
  onStar: (emailId: string) => void;
  onArchive: (emailId: string) => void;
  onDelete: (emailId: string) => void;
  onMarkUnread: (emailId: string) => void;
};

const numbers = new Intl.NumberFormat();

function ListPositionNav({ emailId }: { emailId: string }) {
  const list = useListPosition(emailId);
  if (!list) return null;

  return (
    <div className="ms-auto flex shrink-0 items-center gap-1">
      <span className="px-2 text-xs tabular-nums text-neutral-600 max-sm:hidden dark:text-neutral-400">
        {numbers.format(list.position)} of {numbers.format(list.total)}
      </span>
      <Button variant="ghost" size="icon" title="Newer" aria-label="Newer" disabled={!list.goToPrevious} onClick={list.goToPrevious ?? undefined}>
        <ChevronLeft />
      </Button>
      <Button variant="ghost" size="icon" title="Older" aria-label="Older" disabled={!list.goToNext} onClick={list.goToNext ?? undefined}>
        <ChevronRight />
      </Button>
    </div>
  );
}

export function EmailDetailHeader({ email, onBack, onStar, onArchive, onDelete, onMarkUnread }: EmailDetailHeaderProps) {
  const starred = isStarred(email);
  const { starred: canStar } = useProviderCapabilities();
  const heading = useOpenedThread(email.id);

  return (
    <header className="shrink-0">
      <div className="flex h-12 items-center gap-1 border-b border-neutral-200 px-2 md:px-4 dark:border-neutral-800">
        <Button variant="ghost" size="icon" title="Back" aria-label="Back" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <Button variant="ghost" size="icon" title="Archive (e)" aria-label="Archive" onClick={() => onArchive(email.id)}>
          <Archive />
        </Button>
        <Button variant="ghost" size="icon" title="Delete (#)" aria-label="Delete" onClick={() => onDelete(email.id)}>
          <Trash2 />
        </Button>
        <Button variant="ghost" size="icon" title="Mark unread (u)" aria-label="Mark unread" onClick={() => onMarkUnread(email.id)}>
          <Mail />
        </Button>
        <Button variant="ghost" size="icon" title="Snooze (h)" aria-label="Snooze" onClick={() => requestSnooze(email.id)}>
          <Clock />
        </Button>
        <LabelPicker emails={[email]} />
        <ListPositionNav emailId={email.id} />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-1 pt-4 md:px-6">
        <h1 ref={heading} tabIndex={-1} dir="auto" className="line-clamp-4 min-w-0 text-[22px] font-normal leading-7 outline-none [overflow-wrap:anywhere]">
          {email.subject || '(no subject)'}
        </h1>
        <LabelChips email={email} />
        {canStar && (
          <Button
            variant="ghost"
            size="icon"
            title="Star (s)"
            aria-label={starred ? 'Unstar' : 'Star'}
            aria-pressed={starred}
            onClick={() => onStar(email.id)}
            className="ms-auto"
          >
            <Star className={cn(starred && 'fill-warning text-warning')} />
          </Button>
        )}
      </div>
    </header>
  );
}
