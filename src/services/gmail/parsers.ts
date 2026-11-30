import type { Email, EmailAddress, GmailMessage, GmailMessagePayload } from '@/types/email';
import { parseAddressList } from '@/lib/address';
import { base64UrlDecode } from '@/lib/base64';
import { hasHeaderValue, hasListHeaders, isAutoSubmitted } from '@/services/mail/header-tokens';
import { headerValue } from './headers';
import { collectAttachments } from './attachments';

const PLAIN = 'text/plain';
const HTML = 'text/html';
const CALENDAR_TYPES = ['text/calendar', 'application/ics'];
export const NO_SUBJECT = '(No subject)';
const UNKNOWN_SENDER: EmailAddress = { email: 'unknown@example.com', name: 'Unknown' };

type ExtractedBody = { body: string; isHtml: boolean };

const EMPTY_BODY: ExtractedBody = { body: '', isHtml: false };

const parseAddresses = (value: string): EmailAddress[] =>
  parseAddressList(value).map(({ name, email }) => ({ email, name: name || email }));

const parseDate = (header: string, internalDate?: string): Date => {
  const sent = new Date(header);
  if (header && !Number.isNaN(sent.getTime())) return sent;
  const received = Number(internalDate);
  return internalDate && Number.isFinite(received) ? new Date(received) : sent;
};

const isType = (part: GmailMessagePayload, mimeType: string): boolean => part.mimeType?.toLowerCase() === mimeType;

const findPart = (parts: GmailMessagePayload[], mimeType: string): GmailMessagePayload | undefined => {
  for (const part of parts) {
    if (part.body?.data && isType(part, mimeType)) return part;
    const nested = part.parts && findPart(part.parts, mimeType);
    if (nested) return nested;
  }
  return undefined;
};

const decodePart = (part: GmailMessagePayload | undefined, isHtml: boolean): ExtractedBody | null =>
  part?.body?.data ? { body: base64UrlDecode(part.body.data), isHtml } : null;

const hasCalendarPart = (payload?: GmailMessagePayload): boolean =>
  !!payload && (CALENDAR_TYPES.some((type) => isType(payload, type)) || !!payload.parts?.some(hasCalendarPart));

const extractBodyFromParts = (parts: GmailMessagePayload[]): ExtractedBody =>
  decodePart(findPart(parts, PLAIN), false) ?? decodePart(findPart(parts, HTML), true) ?? EMPTY_BODY;

const extractBody = (payload?: GmailMessagePayload): ExtractedBody => {
  if (payload?.body?.data) return { body: base64UrlDecode(payload.body.data), isHtml: isType(payload, HTML) };
  return payload?.parts ? extractBodyFromParts(payload.parts) : EMPTY_BODY;
};

export const parseMessage = (message: GmailMessage): Email => {
  const header = (name: string): string => headerValue(message, name) ?? '';
  const { body, isHtml } = extractBody(message.payload);
  const parts = message.payload?.parts;
  const cc = parseAddresses(header('Cc'));
  const hasListUnsubscribe = header('List-Unsubscribe') !== '';

  return {
    id: message.id,
    threadId: message.threadId,
    messageId: header('Message-ID') || undefined,
    references: header('References') || undefined,
    snippet: message.snippet ?? '',
    subject: header('Subject') || NO_SUBJECT,
    from: parseAddresses(header('From'))[0] ?? UNKNOWN_SENDER,
    to: parseAddresses(header('To')),
    cc: cc.length > 0 ? cc : undefined,
    date: parseDate(header('Date'), message.internalDate),
    body,
    bodyIsHtml: isHtml,
    htmlBody: !isHtml && parts ? decodePart(findPart(parts, HTML), true)?.body : undefined,
    attachments: collectAttachments(message.id, message.payload),
    isUnread: message.labelIds?.includes('UNREAD') ?? false,
    labels: message.labelIds ?? [],
    hasListUnsubscribe,
    isBulk: hasListHeaders(header('List-Id'), header('Precedence')),
    isAutoSubmitted: isAutoSubmitted(header('Auto-Submitted')),
    isReply: hasHeaderValue(header('In-Reply-To')) || hasHeaderValue(header('References')),
    hasCalendarPart: hasCalendarPart(message.payload),
  };
};
