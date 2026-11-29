import { memo, type MouseEvent } from 'react';
import { Archive, Clock, Mail, MailOpen, Paperclip, Star, Trash2 } from 'lucide-react';
import { cn, formatDate, truncate } from '@/lib/utils';
import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import { CategoryMenu } from '@/features/triage/components/CategoryMenu';
import { requestSnooze } from '@/features/flow/selection';
import { RowCheckbox } from '@/features/bulk/components/RowCheckbox';
import { senderLabel } from '@/features/safe-html/sender-label';
import { archiveEmail, deleteEmail, markAsRead, starEmail } from '../actions';
import { selectEmail } from '../select';

type EmailRowProps = {
  email: Email;
  isSelected: boolean;
};

const SNIPPET_CHARS = 90;
const ABOVE_ROW = 'relative z-10';

const isFollowUpClick = (event: MouseEvent): boolean => event.detail > 1;

export const EmailRow = memo(function EmailRow({ email, isSelected }: EmailRowProps) {
  const isStarred = email.labels.includes('STARRED');
  const stopAnd = (action: () => void) => (event: MouseEvent) => {
    event.stopPropagation();
    if (!isFollowUpClick(event)) action();
  };

  return (
    <div
      data-testid="email-row"
      className={cn(
        'group relative flex items-center gap-3 border-b border-neutral-100 px-4 py-2 text-sm pointer-coarse:min-h-12 dark:border-neutral-900',
        isSelected
          ? 'bg-accent-50 dark:bg-accent-600/20'
          : email.isUnread
            ? 'bg-surface hover:bg-neutral-50 dark:hover:bg-neutral-900'
            : 'bg-neutral-50 hover:bg-neutral-100 dark:bg-neutral-900/40 dark:hover:bg-neutral-900'
      )}
    >
      <span className={cn(ABOVE_ROW, 'flex')}>
        <RowCheckbox emailId={email.id} subject={email.subject} />
      </span>

      <button
        type="button"
        onClick={stopAnd(() => starEmail(email.id))}
        aria-label={isStarred ? 'Unstar' : 'Star'}
        aria-pressed={isStarred}
        className={cn(
          ABOVE_ROW,
          'flex shrink-0 items-center justify-center rounded pointer-coarse:-m-3 pointer-coarse:size-11',
          isStarred ? 'text-warning' : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
        )}
      >
        <Star className={cn('h-4 w-4', isStarred && 'fill-current')} />
      </button>

      <button
        type="button"
        onClick={(event) => {
          if (!isFollowUpClick(event)) void selectEmail(email);
        }}
        aria-current={isSelected ? 'true' : undefined}
        className="flex min-w-0 flex-1 items-center gap-3 text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent-500"
      >
        <span dir="auto" className={cn('w-28 shrink-0 truncate sm:w-52', email.isUnread && 'font-semibold')}>
          {senderLabel(email.from)}
        </span>
        <span dir="auto" className="min-w-0 flex-1 truncate">
          <bdi className={cn(email.isUnread && 'font-semibold')}>{email.subject || '(no subject)'}</bdi>
          <span className="text-neutral-500"> - {truncate(email.snippet || email.body, SNIPPET_CHARS)}</span>
        </span>
      </button>

      {!!email.attachments?.length && (
        <Paperclip className="h-3.5 w-3.5 shrink-0 text-neutral-500" role="img" aria-label="Has attachments" />
      )}

      <span className={ABOVE_ROW}>
        <CategoryMenu emailId={email.id} labels={email.labels} />
      </span>

      <span className="shrink-0 text-xs tabular-nums text-neutral-500 pointer-fine:group-focus-within:hidden pointer-fine:group-hover:hidden">
        {formatDate(email.date)}
      </span>

      <div className={cn(ABOVE_ROW, 'hidden shrink-0 gap-0.5 pointer-fine:group-focus-within:flex pointer-fine:group-hover:flex')}>
        <Button variant="ghost" size="icon" aria-label="Archive" onClick={stopAnd(() => archiveEmail(email.id))}>
          <Archive />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Snooze" onClick={stopAnd(() => requestSnooze(email.id))}>
          <Clock />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Delete" onClick={stopAnd(() => deleteEmail(email.id))}>
          <Trash2 />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={email.isUnread ? 'Mark as read' : 'Mark as unread'}
          onClick={stopAnd(() => markAsRead(email.id, email.isUnread))}
        >
          {email.isUnread ? <MailOpen /> : <Mail />}
        </Button>
      </div>
    </div>
  );
});
