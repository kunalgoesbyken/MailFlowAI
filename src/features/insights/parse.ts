import type { GmailMessage } from '@/types/email';
import { parseAddress } from '@/services/gmail/address';
import { headerValue, messageTimeMs } from '@/services/gmail/headers';
import { UNKNOWN_SENDER } from './limits';
import type { MessageRecord } from './types';

export const INSIGHT_HEADERS = ['From', 'Date', 'List-Unsubscribe', 'List-Id'] as const;

const SKIPPED_LABELS = ['DRAFT', 'CHAT'];

export const toRecord = (message: GmailMessage): MessageRecord | null => {
  const labels = message.labelIds ?? [];
  if (labels.some((label) => SKIPPED_LABELS.includes(label))) return null;

  const from = parseAddress(headerValue(message, 'From') ?? '');
  const email = from.email.toLowerCase();
  const senderEmail = email.includes('@') ? email : UNKNOWN_SENDER;

  return {
    id: message.id,
    threadId: message.threadId,
    dateMs: messageTimeMs(message),
    sent: labels.includes('SENT'),
    inInbox: labels.includes('INBOX'),
    unread: labels.includes('UNREAD'),
    newsletter: Boolean(headerValue(message, 'List-Unsubscribe') || headerValue(message, 'List-Id')),
    senderEmail,
    senderName: from.name || senderEmail,
  };
};
