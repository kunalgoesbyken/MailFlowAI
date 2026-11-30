import type { Email } from '@/types/email';
import { senderWithAddress } from '@/lib/sender';
import type { MailProvider } from '@/services/mail/ports';
import { cleanedBody } from '@/features/voice/clean-body';
import { MailboxReadError, READ_LIMITS, type EmailContent, type EmailSummary, type MailboxReader } from '../mailbox-reader';
import { sanitizeLine } from '../sanitize';
import type { KnownEmails } from './known-emails';

const dateOf = (email: Email): string => {
  const time = new Date(email.date).getTime();
  return Number.isNaN(time) ? '' : new Date(time).toISOString();
};

export const summarize = (email: Email): EmailSummary => ({
  id: email.id,
  threadId: email.threadId,
  from: sanitizeLine(senderWithAddress(email.from), READ_LIMITS.headerChars),
  subject: sanitizeLine(email.subject, READ_LIMITS.headerChars),
  date: dateOf(email),
  snippet: sanitizeLine(email.snippet, READ_LIMITS.snippetChars),
  isUnread: email.isUnread,
});

const toContent = (email: Email, bodyChars: number): EmailContent => ({
  ...summarize(email),
  to: sanitizeLine(email.to.map(senderWithAddress).join(', '), READ_LIMITS.recipientChars),
  body: cleanedBody(email, bodyChars),
});

const KNOWN_ONLY = 'Unknown id. Use ids from search results or the app context.';

export const createProviderReader = ({ reader }: Pick<MailProvider, 'reader'>, known: KnownEmails): MailboxReader => ({
  search: async ({ filters, max }) => {
    const { items, ignored } = await reader.search(filters, { limit: max });
    known.remember(items);
    return { emails: items.map(summarize), ignoredFilters: ignored };
  },

  read: async (emailId) => {
    if (!known.get(emailId)) throw new MailboxReadError(KNOWN_ONLY);
    const email = await reader.get(emailId);
    known.remember([email]);
    return toContent(email, READ_LIMITS.bodyChars);
  },

  thread: async (threadId) => {
    if (!known.hasThread(threadId)) throw new MailboxReadError(KNOWN_ONLY);
    const messages = await reader.thread(threadId);
    known.remember(messages);
    const recent = messages.slice(-READ_LIMITS.threadMessages);
    return {
      totalMessages: messages.length,
      omittedOlderMessages: messages.length - recent.length,
      messages: recent.map((email) => toContent(email, READ_LIMITS.threadBodyChars)),
    };
  },
});
