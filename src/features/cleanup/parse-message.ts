import type { GmailMessage } from '@/types/email';
import { extractEmailAddress, extractName } from '@/lib/utils';
import { parseListUnsubscribe } from './unsubscribe';
import type { ScannedMessage } from './types';

export const SCAN_HEADERS = ['From', 'List-Unsubscribe', 'List-Unsubscribe-Post', 'Subject', 'Date'] as const;
export const RECIPIENT_HEADERS = ['To', 'Cc'] as const;

const UNKNOWN_SENDER = 'unknown sender';

const headerValue = (message: GmailMessage, name: string): string | undefined =>
  message.payload?.headers?.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value;

const messageTimeMs = (message: GmailMessage): number => {
  const internal = Number(message.internalDate);
  if (Number.isFinite(internal) && internal > 0) return internal;
  const parsed = Date.parse(headerValue(message, 'Date') ?? '');
  return Number.isNaN(parsed) ? 0 : parsed;
};

export const parseScannedMessage = (message: GmailMessage): ScannedMessage => {
  const from = headerValue(message, 'From') ?? '';
  const email = extractEmailAddress(from).trim().toLowerCase();

  return {
    id: message.id,
    threadId: message.threadId,
    labelIds: message.labelIds ?? [],
    senderEmail: email.includes('@') ? email : UNKNOWN_SENDER,
    senderName: extractName(from) || email,
    subject: headerValue(message, 'Subject') ?? '',
    snippet: message.snippet ?? '',
    dateMs: messageTimeMs(message),
    unsubscribe: parseListUnsubscribe(
      headerValue(message, 'List-Unsubscribe'),
      headerValue(message, 'List-Unsubscribe-Post')
    ),
  };
};

export const parseRecipients = (message: GmailMessage): string[] =>
  RECIPIENT_HEADERS.flatMap((name) => (headerValue(message, name) ?? '').split(','))
    .map((part) => extractEmailAddress(part.trim()).trim().toLowerCase())
    .filter((address) => address.includes('@'));
