import type { ComposeDraft } from '@/store/types';
import type { Email, EmailAddress } from '@/types/email';
import { formatDateTime } from '@/lib/format';
import { senderWithAddress } from '@/lib/sender';
import { forwardSubject, replySubject } from '@/lib/subject';
import { htmlToText } from '@/lib/html-text';

const LINE_BREAK = '\n';
const QUOTE_DIVIDER = `${LINE_BREAK}${LINE_BREAK}----------${LINE_BREAK}`;
const QUOTE_PREFIX = '> ';
const MAX_QUOTE_CHARS = 20_000;
const QUOTE_TRIMMED_NOTE = '[quoted text trimmed]';

type ReplyOptions = {
  to?: string;
  draft?: string;
  isAIComposed?: boolean;
};

const plainBody = (email: Email): string => (email.bodyIsHtml ? htmlToText(email.body).trim() : email.body);

const boundedText = (text: string): string => {
  const chars = Array.from(text.trim());
  if (chars.length <= MAX_QUOTE_CHARS) return chars.join('');
  return `${chars.slice(0, MAX_QUOTE_CHARS).join('')}${LINE_BREAK}${QUOTE_TRIMMED_NOTE}`;
};

const quoted = (text: string): string =>
  text
    .split(LINE_BREAK)
    .map((line) => `${QUOTE_PREFIX}${line}`.trimEnd())
    .join(LINE_BREAK);

const addressList = (people: EmailAddress[]): string => people.map(senderWithAddress).join(', ');

export const buildReplyCompose = (
  email: Email,
  { to = email.from.email, draft = '', isAIComposed = false }: ReplyOptions = {}
): Pick<ComposeDraft, 'to' | 'subject' | 'body' | 'isAIComposed' | 'replyTo'> => {
  const attribution = `On ${formatDateTime(email.date)}, ${senderWithAddress(email.from)} wrote:`;
  return {
    to,
    subject: replySubject(email.subject),
    body: `${draft}${QUOTE_DIVIDER}${attribution}${LINE_BREAK}${quoted(boundedText(plainBody(email)))}`,
    isAIComposed,
    replyTo: { threadId: email.threadId, messageId: email.messageId, references: email.references },
  };
};

const forwardHeader = (email: Email): string => {
  const lines = [
    `From: ${senderWithAddress(email.from)}`,
    `Date: ${formatDateTime(email.date)}`,
    `Subject: ${email.subject}`,
    `To: ${addressList(email.to)}`,
  ];
  if (email.cc?.length) lines.push(`Cc: ${addressList(email.cc)}`);
  return lines.join(LINE_BREAK);
};

export const buildForwardCompose = (email: Email): Pick<ComposeDraft, 'subject' | 'body'> => ({
  subject: forwardSubject(email.subject),
  body: `${QUOTE_DIVIDER}Forwarded message:${LINE_BREAK}${forwardHeader(email)}${LINE_BREAK}${LINE_BREAK}${boundedText(plainBody(email))}`,
});

export const splitQuote = (body: string): { own: string; quoted: string } => {
  const at = body.indexOf(QUOTE_DIVIDER);
  return at === -1 ? { own: body, quoted: '' } : { own: body.slice(0, at), quoted: body.slice(at) };
};
