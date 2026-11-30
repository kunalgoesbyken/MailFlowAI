import { z } from 'zod';
import { senderLabel } from '@/lib/sender';
import { parseAddress } from '@/lib/address';
import type { Email } from '@/types/email';
import { READ_LIMITS, type EmailSummary } from '../mailbox-reader';
import { sanitizeLine } from '../sanitize';

export const SHOW_EMAILS_TOOL = 'showEmails';

export const MAX_LISTED_EMAILS = READ_LIMITS.maxResults;

export const listedEmailSchema = z.object({
  id: z.string(),
  sender: z.string(),
  subject: z.string(),
  date: z.string(),
  isUnread: z.boolean(),
});

export const showEmailsOutputSchema = z.object({ ok: z.literal(true), emails: z.array(listedEmailSchema).max(MAX_LISTED_EMAILS) });

export type ListedEmail = z.output<typeof listedEmailSchema>;

type HeaderFields = Pick<EmailSummary, 'id' | 'from' | 'subject' | 'date' | 'isUnread'>;

export const toIsoDate = (value: Date | string | number): string => {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? '' : new Date(time).toISOString();
};

const cleanSubject = (subject: string): string => sanitizeLine(subject, READ_LIMITS.headerChars);

export const listedFromHeaders = ({ id, from, subject, date, isUnread }: HeaderFields): ListedEmail => {
  const address = parseAddress(from);
  return {
    id,
    sender: sanitizeLine(address.email ? senderLabel(address) : from, READ_LIMITS.headerChars),
    subject: cleanSubject(subject),
    date: toIsoDate(date),
    isUnread,
  };
};

export const listedFromEmail = (email: Email): ListedEmail => ({
  id: email.id,
  sender: sanitizeLine(senderLabel(email.from), READ_LIMITS.headerChars),
  subject: cleanSubject(email.subject),
  date: toIsoDate(email.date),
  isUnread: email.isUnread,
});
