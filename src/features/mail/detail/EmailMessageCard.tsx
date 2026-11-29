import { formatFullDate } from '@/lib/utils';
import type { Email, EmailAddress } from '@/types/email';
import { MessageBody } from '@/features/safe-html/components/MessageBody';
import { AttachmentList } from '@/features/attachments/components/AttachmentList';

const NAME_SEPARATOR = ', ';

const hasDistinctName = ({ name, email }: EmailAddress): boolean => !!name && name.toLowerCase() !== email.toLowerCase();

const addressLabel = (person: EmailAddress): string =>
  hasDistinctName(person) ? `${person.name} <${person.email}>` : person.email;

const recipientLabels = (people: EmailAddress[]): string => people.map(addressLabel).join(NAME_SEPARATOR);

const isoDate = (date: Date): string | undefined => {
  const time = new Date(date).getTime();
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
};

export function EmailMessageCard({ msg }: { msg: Email }) {
  return (
    <article className="border-b border-neutral-200 py-4 last:border-b-0 dark:border-neutral-800">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            <bdi>{hasDistinctName(msg.from) ? msg.from.name : msg.from.email}</bdi>
            {hasDistinctName(msg.from) && <span className="font-normal text-neutral-500"> &lt;{msg.from.email}&gt;</span>}
          </p>
          <p className="truncate text-xs text-neutral-500">
            to <bdi>{recipientLabels(msg.to)}</bdi>
            {!!msg.cc?.length && (
              <>
                , cc <bdi>{recipientLabels(msg.cc)}</bdi>
              </>
            )}
          </p>
        </div>
        <time dateTime={isoDate(msg.date)} className="shrink-0 text-xs tabular-nums text-neutral-500">
          {formatFullDate(msg.date)}
        </time>
      </div>

      <MessageBody msg={msg} />
      <AttachmentList attachments={msg.attachments} />
    </article>
  );
}
