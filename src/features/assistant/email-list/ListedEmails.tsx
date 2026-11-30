import { cn } from '@/lib/utils';
import { formatDateTime } from '@/lib/format';
import { formatEmailAge } from './email-age';
import type { ListedEmail } from './listed-email';
import { openListedEmail } from './open-listed-email';

const NO_SUBJECT = '(no subject)';

export function ListedEmails({ emails }: { emails: ListedEmail[] }) {
  return (
    <ul aria-label="Emails" className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      {emails.map((email) => (
        <li key={email.id}>
          <button
            type="button"
            onClick={() => void openListedEmail(email.id)}
            className="flex w-full min-w-0 flex-col gap-0.5 px-3 py-2 text-start text-sm hover:bg-hover focus-visible:bg-hover"
          >
            <span className="flex min-w-0 items-baseline justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5">
                {email.isUnread && <span role="img" aria-label="Unread" className="size-2 shrink-0 rounded-full bg-accent-600" />}
                <span dir="auto" className={cn('truncate', !email.isUnread && 'text-ink-muted')}>
                  {email.sender}
                </span>
              </span>
              <time dateTime={email.date || undefined} title={formatDateTime(email.date)} className="shrink-0 text-xs tabular-nums text-ink-muted">
                {formatEmailAge(email.date)}
              </time>
            </span>
            <span dir="auto" className="truncate font-semibold">
              {email.subject || NO_SUBJECT}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
