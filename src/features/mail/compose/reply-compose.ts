import type { ComposeDraft } from '@/store/types';
import type { Email } from '@/types/email';
import { formatFullDate } from '@/lib/utils';
import { forwardSubject, replySubject } from '@/lib/subject';
import { htmlToOwnText, htmlToText } from '@/lib/html-text';

const QUOTE_DIVIDER = '\n\n----------\n';

const QUOTE_PREVIEW_CHARS = 200;
const ELLIPSIS = '...';

type ReplyOptions = {
  to?: string;
  draft?: string;
  isAIComposed?: boolean;
};

const senderLabel = (email: Email): string => email.from.name || email.from.email;

const plainBody = (email: Email): string => (email.bodyIsHtml ? htmlToText(email.body).trim() : email.body);

const quotePreview = (email: Email): string => {
  const text = (email.bodyIsHtml ? htmlToOwnText(email.body) : email.body).trim();
  const chars = Array.from(text);
  return chars.length > QUOTE_PREVIEW_CHARS ? `${chars.slice(0, QUOTE_PREVIEW_CHARS).join('')}${ELLIPSIS}` : text;
};

export const buildReplyCompose = (
  email: Email,
  { to = email.from.email, draft = '', isAIComposed = false }: ReplyOptions = {}
): Pick<ComposeDraft, 'to' | 'subject' | 'body' | 'isAIComposed' | 'replyTo'> => ({
  to,
  subject: replySubject(email.subject),
  body: `${draft}${QUOTE_DIVIDER}On ${formatFullDate(email.date)}, ${senderLabel(email)} wrote:\n${quotePreview(email)}`,
  isAIComposed,
  replyTo: { threadId: email.threadId, messageId: email.messageId, references: email.references },
});

export const buildForwardCompose = (email: Email): Pick<ComposeDraft, 'subject' | 'body'> => ({
  subject: forwardSubject(email.subject),
  body: `${QUOTE_DIVIDER}Forwarded message:\nFrom: ${senderLabel(email)}\nSubject: ${email.subject}\n\n${plainBody(email)}`,
});

export const splitQuote = (body: string): { own: string; quoted: string } => {
  const at = body.indexOf(QUOTE_DIVIDER);
  return at === -1 ? { own: body, quoted: '' } : { own: body.slice(0, at), quoted: body.slice(at) };
};
