import type { GmailMessage } from '@/types/email';
import { extractEmailAddress, extractName } from '@/lib/utils';
import { UNKNOWN_SENDER } from './limits';
import type { MessageRecord } from './types';

export const INSIGHT_HEADERS = ['From', 'Date', 'List-Unsubscribe', 'List-Id'] as const;

const SKIPPED_LABELS = ['DRAFT', 'CHAT'];

const headerValue = (message: GmailMessage, name: string): string | undefined =>
  message.payload?.headers?.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value;

const messageTimeMs = (message: GmailMessage): number => {
  const internal = Number(message.internalDate);
  if (Number.isFinite(internal) && internal > 0) return internal;
  const parsed = Date.parse(headerValue(message, 'Date') ?? '');
  return Number.isNaN(parsed) ? 0 : parsed;
};

export const toRecord = (message: GmailMessage): MessageRecord | null => {
  const labels = message.labelIds ?? [];
  if (labels.some((label) => SKIPPED_LABELS.includes(label))) return null;

  const from = headerValue(message, 'From') ?? '';
  const email = extractEmailAddress(from).trim().toLowerCase();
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
    senderName: extractName(from).trim() || senderEmail,
  };
};
