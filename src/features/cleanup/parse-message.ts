import type { GmailMessage } from '@/types/email';
import { parseAddress, parseAddressList } from '@/services/gmail/address';
import { headerValue, messageTimeMs } from '@/services/gmail/headers';
import { senderKey } from './sender-key';
import { parseListUnsubscribe } from './unsubscribe';
import type { ScannedMessage } from './types';

export const SCAN_HEADERS = [
  'From',
  'Subject',
  'Date',
  'List-Unsubscribe',
  'List-Unsubscribe-Post',
  'List-Id',
  'In-Reply-To',
  'References',
  'Auto-Submitted',
  'Precedence',
] as const;

export const RECIPIENT_HEADERS = ['To', 'Cc'] as const;

const UNKNOWN_SENDER = 'unknown sender';
const NOT_AUTO_SUBMITTED = 'no';
const BULK_PRECEDENCE = new Set(['bulk', 'list', 'junk']);
const PARAMETER_SEPARATOR = ';';

const headerToken = (message: GmailMessage, name: string): string =>
  (headerValue(message, name) ?? '').split(PARAMETER_SEPARATOR)[0].trim().toLowerCase();

const hasHeader = (message: GmailMessage, name: string): boolean => Boolean(headerValue(message, name)?.trim());

const isAutomated = (message: GmailMessage): boolean => {
  const autoSubmitted = headerToken(message, 'Auto-Submitted');
  return (
    (autoSubmitted !== '' && autoSubmitted !== NOT_AUTO_SUBMITTED) ||
    BULK_PRECEDENCE.has(headerToken(message, 'Precedence')) ||
    hasHeader(message, 'List-Id')
  );
};

const isAddress = (value: string): boolean => value.includes('@');

export const parseScannedMessage = (message: GmailMessage): ScannedMessage => {
  const from = parseAddress(headerValue(message, 'From') ?? '');
  const email = from.email.toLowerCase();
  const known = isAddress(email);

  return {
    id: message.id,
    threadId: message.threadId,
    labelIds: message.labelIds ?? [],
    senderEmail: known ? email : UNKNOWN_SENDER,
    senderKey: known ? senderKey(email) : UNKNOWN_SENDER,
    senderName: from.name || email,
    subject: headerValue(message, 'Subject') ?? '',
    snippet: message.snippet ?? '',
    dateMs: messageTimeMs(message),
    hasReplyHeaders: hasHeader(message, 'In-Reply-To') || hasHeader(message, 'References'),
    isAutomated: isAutomated(message),
    unsubscribe: parseListUnsubscribe(
      headerValue(message, 'List-Unsubscribe'),
      headerValue(message, 'List-Unsubscribe-Post')
    ),
  };
};

export const parseRecipientKeys = (message: GmailMessage): string[] =>
  RECIPIENT_HEADERS.flatMap((name) => parseAddressList(headerValue(message, name) ?? ''))
    .map(({ email }) => email)
    .filter(isAddress)
    .map(senderKey);
