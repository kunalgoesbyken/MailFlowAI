import type { ComposeDraft } from '@/store/types';
import type { EmailForm } from './compose-schema';
import type { DraftContent } from './drafts';
import { splitQuote } from './reply-compose';

type DraftFields = Pick<ComposeDraft, 'to' | 'subject' | 'body' | 'cc' | 'bcc'>;

export const formValues = ({ to, subject, body, cc, bcc }: DraftFields): EmailForm => {
  const { own, quoted } = splitQuote(body);
  return { to, subject, body: own, quoted, cc, bcc };
};

export const joinedBody = ({ body, quoted }: Pick<EmailForm, 'body' | 'quoted'>): string => `${body}${quoted}`;

export const hasText = ({ to, subject, body, cc, bcc }: Pick<DraftContent, 'to' | 'subject' | 'body' | 'cc' | 'bcc'>): boolean =>
  [to, subject, body, cc, bcc].some((value) => value.trim() !== '');

export const contentOf = (values: EmailForm, replyTo: ComposeDraft['replyTo']): DraftContent => ({
  to: values.to,
  cc: values.cc,
  bcc: values.bcc,
  subject: values.subject,
  body: joinedBody(values),
  replyTo,
});
