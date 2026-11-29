import { Forward, Reply } from 'lucide-react';
import { cn, formatDate, formatFullDate } from '@/lib/utils';
import type { Email, EmailAddress } from '@/types/email';
import { Button } from '@/components/ui/button';
import { MessageBody } from '@/features/safe-html/components/MessageBody';
import { AttachmentList } from '@/features/attachments/components/AttachmentList';
import { SenderAvatar } from '../avatar/SenderAvatar';
import { startForward, startReply } from '../compose/start';

const NAME_SEPARATOR = ', ';

const hasDistinctName = ({ name, email }: EmailAddress): boolean => !!name && name.toLowerCase() !== email.toLowerCase();

const displayName = (person: EmailAddress): string => (hasDistinctName(person) && person.name) || person.email;

const addressLabel = (person: EmailAddress): string =>
  hasDistinctName(person) ? `${person.name} <${person.email}>` : person.email;

const recipientLabels = (people: EmailAddress[]): string => people.map(addressLabel).join(NAME_SEPARATOR);

const isoDate = (date: Date): string | undefined => {
  const time = new Date(date).getTime();
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
};

type EmailMessageCardProps = {
  msg: Email;
  isExpanded: boolean;
  onExpand: () => void;
};

const ARTICLE = 'border-b border-neutral-200 last:border-b-0 dark:border-neutral-800';

function CollapsedMessage({ msg, onExpand }: Pick<EmailMessageCardProps, 'msg' | 'onExpand'>) {
  return (
    <article className={ARTICLE}>
      <button
        type="button"
        aria-expanded={false}
        onClick={onExpand}
        className="flex w-full items-center gap-3 px-4 py-2 text-start hover:bg-neutral-100 md:px-6 dark:hover:bg-neutral-900"
      >
        <SenderAvatar sender={msg.from} />
        <span dir="auto" className="w-32 shrink-0 truncate text-sm font-semibold max-sm:w-24 md:w-48">
          {displayName(msg.from)}
        </span>
        <span dir="auto" className="min-w-0 flex-1 truncate text-sm text-neutral-600 dark:text-neutral-400">
          {msg.snippet}
        </span>
        <time dateTime={isoDate(msg.date)} className="shrink-0 text-xs tabular-nums text-neutral-600 dark:text-neutral-400">
          {formatDate(msg.date)}
        </time>
      </button>
    </article>
  );
}

function ExpandedMessage({ msg }: { msg: Email }) {
  return (
    <article className={cn(ARTICLE, 'px-4 py-4 md:px-6')}>
      <div className="flex items-start gap-3">
        <SenderAvatar sender={msg.from} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-x-2">
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">
              <bdi>{displayName(msg.from)}</bdi>
              {hasDistinctName(msg.from) && <span className="font-normal text-neutral-600 dark:text-neutral-400"> &lt;{msg.from.email}&gt;</span>}
            </p>
            <time dateTime={isoDate(msg.date)} className="shrink-0 text-xs tabular-nums text-neutral-600 dark:text-neutral-400">
              {formatFullDate(msg.date)}
            </time>
            <Button variant="ghost" size="icon" title="Reply" aria-label="Reply" onClick={() => startReply(msg.id)}>
              <Reply />
            </Button>
            <Button variant="ghost" size="icon" title="Forward" aria-label="Forward" onClick={() => startForward(msg.id)}>
              <Forward />
            </Button>
          </div>
          <p className="truncate text-xs text-neutral-600 dark:text-neutral-400">
            to <bdi>{recipientLabels(msg.to)}</bdi>
            {!!msg.cc?.length && (
              <>
                , cc <bdi>{recipientLabels(msg.cc)}</bdi>
              </>
            )}
          </p>
        </div>
      </div>
      <div className="mt-4 md:ps-[3.25rem]">
        <MessageBody msg={msg} />
        <AttachmentList attachments={msg.attachments} />
      </div>
    </article>
  );
}

export function EmailMessageCard({ msg, isExpanded, onExpand }: EmailMessageCardProps) {
  return isExpanded ? <ExpandedMessage msg={msg} /> : <CollapsedMessage msg={msg} onExpand={onExpand} />;
}
