import type { ComposeDraft } from '@/types/store';
import type { Email } from '@/types/email';
import { formatFullDate } from '@/lib/utils';
import { replySubject } from '@/lib/subject';
import { htmlToText } from './html-text';

export const QUOTE_DIVIDER = '\n\n----------\n';

const QUOTE_PREVIEW_CHARS = 200;
const ELLIPSIS = '...';

type ReplyOptions = {
  to?: string;
  draft?: string;
  isAIComposed?: boolean;
};

const quotePreview = (email: Pick<Email, 'body' | 'bodyIsHtml'>): string => {
  const text = (email.bodyIsHtml ? htmlToText(email.body) : email.body).trim();
  const chars = Array.from(text);
  return chars.length > QUOTE_PREVIEW_CHARS ? `${chars.slice(0, QUOTE_PREVIEW_CHARS).join('')}${ELLIPSIS}` : text;
};

export const buildReplyCompose = (
  email: Email,
  { to = email.from.email, draft = '', isAIComposed = false }: ReplyOptions = {}
): Pick<ComposeDraft, 'to' | 'subject' | 'body' | 'isAIComposed'> => ({
  to,
  subject: replySubject(email.subject),
  body: `${draft}${QUOTE_DIVIDER}On ${formatFullDate(email.date)}, ${email.from.name || email.from.email} wrote:\n${quotePreview(email)}`,
  isAIComposed,
});

export const splitQuote = (body: string): { own: string; quoted: string } => {
  const at = body.indexOf(QUOTE_DIVIDER);
  return at === -1 ? { own: body, quoted: '' } : { own: body.slice(0, at), quoted: body.slice(at) };
};
