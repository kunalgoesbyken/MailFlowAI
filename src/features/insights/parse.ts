import type { MessageMeta } from '@/services/mail/types';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { parseAddress } from '@/lib/address';
import { senderLabel } from '@/lib/sender';
import { UNKNOWN_SENDER } from './limits';
import type { MailboxCounts, MessageRecord, SourceCounts } from './types';

const GMAIL_CHAT_LABEL = 'CHAT';
const SKIPPED_LABELS: string[] = [SYSTEM_LABEL.draft, GMAIL_CHAT_LABEL];

export const toRecord = (meta: MessageMeta): MessageRecord | null => {
  const { labels } = meta;
  if (labels.some((label) => SKIPPED_LABELS.includes(label))) return null;

  const from = parseAddress(meta.from);
  const email = from.email.toLowerCase();
  const senderEmail = email.includes('@') ? email : UNKNOWN_SENDER;

  return {
    id: meta.id,
    threadId: meta.threadId,
    dateMs: meta.dateMs,
    sent: labels.includes(SYSTEM_LABEL.sent),
    inInbox: labels.includes(SYSTEM_LABEL.inbox),
    unread: labels.includes(SYSTEM_LABEL.unread),
    newsletter: Boolean(meta.listUnsubscribe || meta.listId),
    senderEmail,
    senderName: senderLabel({ name: from.name, email: senderEmail }),
  };
};

export const toMailboxCounts = ({ mailboxTotal, inbox }: SourceCounts, records: MessageRecord[]): MailboxCounts => {
  const inInbox = records.filter((record) => record.inInbox);
  return {
    mailboxTotal: mailboxTotal || records.length,
    inboxTotal: inbox?.total ?? inInbox.length,
    inboxUnread: inbox?.unread ?? inInbox.filter((record) => record.unread).length,
  };
};
