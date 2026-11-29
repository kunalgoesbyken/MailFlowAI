import type { Email, EmailAddress, GmailHeader, GmailMessage, GmailMessagePayload } from '@/types/email';
import { base64UrlDecode, extractEmailAddress, extractName } from '@/lib/utils';
import { collectAttachments } from './attachments';

const PLAIN = 'text/plain';
const HTML = 'text/html';
const NO_SUBJECT = '(No subject)';
const UNKNOWN_SENDER: EmailAddress = { email: 'unknown@example.com', name: 'Unknown' };

type ExtractedBody = { body: string; isHtml: boolean };

const EMPTY_BODY: ExtractedBody = { body: '', isHtml: false };

const headerReader =
  (headers: GmailHeader[]) =>
  (name: string): string =>
    headers.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value ?? '';

export const splitAddressList = (value: string): string[] => {
  const parts: string[] = [];
  let current = '';
  let quoted = false;
  let escaped = false;

  for (const char of value) {
    if (escaped) {
      escaped = false;
    } else if (char === '\\' && quoted) {
      escaped = true;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  parts.push(current);

  return parts.map((part) => part.trim()).filter(Boolean);
};

const parseAddress = (value: string): EmailAddress | null => {
  const email = extractEmailAddress(value);
  return email ? { email, name: extractName(value) || email } : null;
};

const parseAddressList = (value: string): EmailAddress[] =>
  splitAddressList(value)
    .map(parseAddress)
    .filter((address) => address !== null);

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

export const extractBodyFromParts = (parts: GmailMessagePayload[]): ExtractedBody =>
  decodePart(findPart(parts, PLAIN), false) ?? decodePart(findPart(parts, HTML), true) ?? EMPTY_BODY;

const extractBody = (payload?: GmailMessagePayload): ExtractedBody => {
  if (payload?.body?.data) return { body: base64UrlDecode(payload.body.data), isHtml: isType(payload, HTML) };
  return payload?.parts ? extractBodyFromParts(payload.parts) : EMPTY_BODY;
};

export const parseMessage = (message: GmailMessage): Email => {
  const header = headerReader(message.payload?.headers ?? []);
  const { body, isHtml } = extractBody(message.payload);
  const parts = message.payload?.parts;
  const cc = parseAddressList(header('Cc'));

  return {
    id: message.id,
    threadId: message.threadId,
    messageId: header('Message-ID') || undefined,
    references: header('References') || undefined,
    snippet: message.snippet ?? '',
    subject: header('Subject') || NO_SUBJECT,
    from: parseAddress(header('From')) ?? UNKNOWN_SENDER,
    to: parseAddressList(header('To')),
    cc: cc.length > 0 ? cc : undefined,
    date: parseDate(header('Date'), message.internalDate),
    body,
    bodyIsHtml: isHtml,
    htmlBody: !isHtml && parts ? decodePart(findPart(parts, HTML), true)?.body : undefined,
    attachments: collectAttachments(message.id, message.payload),
    isUnread: message.labelIds?.includes('UNREAD') ?? false,
    labels: message.labelIds ?? [],
    hasListUnsubscribe: header('List-Unsubscribe') !== '',
  };
};
