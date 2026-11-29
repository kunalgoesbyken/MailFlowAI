import { ArrowLeft, Archive, ChevronLeft, ChevronRight, Clock, Mail, Star, Trash2 } from 'lucide-react';
import type { Email } from '@/types/email';
import { cn } from '@/lib/utils';
import { formatCount } from '@/lib/format';
import { IconButton } from '@/components/ui/icon-button';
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

function ListPositionNav({ emailId }: { emailId: string }) {
  const list = useListPosition(emailId);
  if (!list) return null;

  return (
    <div className="ms-auto flex shrink-0 items-center gap-1">
      <span className="px-2 text-xs tabular-nums text-ink-muted max-sm:hidden">
        {formatCount(list.position)} of {formatCount(list.total)}
      </span>
      <IconButton icon={ChevronLeft} label="Newer" disabled={!list.goToPrevious} onClick={list.goToPrevious ?? undefined} />
      <IconButton icon={ChevronRight} label="Older" disabled={!list.goToNext} onClick={list.goToNext ?? undefined} />
    </div>
  );
}

export function EmailDetailHeader({ email, onBack, onStar, onArchive, onDelete, onMarkUnread }: EmailDetailHeaderProps) {
  const starred = isStarred(email);
  const { starred: canStar } = useProviderCapabilities();
  const heading = useOpenedThread(email.id);

  return (
    <header className="shrink-0">
      <div className="flex h-12 items-center gap-1 border-b border-line px-2 md:px-4">
        <IconButton icon={ArrowLeft} label="Back" onClick={onBack} />
        <IconButton icon={Archive} label="Archive" onClick={() => onArchive(email.id)} />
        <IconButton icon={Trash2} label="Delete" onClick={() => onDelete(email.id)} />
        <IconButton icon={Mail} label="Mark unread" onClick={() => onMarkUnread(email.id)} />
        <IconButton icon={Clock} label="Snooze" onClick={() => requestSnooze(email.id)} />
        <LabelPicker emails={[email]} />
        <ListPositionNav emailId={email.id} />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-1 pt-4 md:px-6">
        <h1 ref={heading} tabIndex={-1} dir="auto" className="line-clamp-4 min-w-0 text-title font-normal outline-none [overflow-wrap:anywhere]">
          {email.subject || '(no subject)'}
        </h1>
        <LabelChips email={email} />
        {canStar && (
          <IconButton
            icon={Star}
            label={starred ? 'Unstar' : 'Star'}
            aria-pressed={starred}
            onClick={() => onStar(email.id)}
            className={cn('ms-auto', starred && 'text-warning [&_svg]:fill-current')}
          />
        )}
      </div>
    </header>
  );
}
