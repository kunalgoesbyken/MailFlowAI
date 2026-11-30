import { tool } from 'ai';
import { z } from 'zod';
import { UNTRUSTED_RESULT_NOTICE } from '@/lib/prompt';
import type { ChatContextData } from './chat-request';
import { listedFromHeaders, MAX_LISTED_EMAILS, type ListedEmail } from './email-list/listed-email';
import type { EmailSummary, MailboxReader } from './mailbox-reader';
import { idSchema } from './read-tools';

const UNKNOWN_EMAILS = 'None of those ids are known. Use ids from the app context or from search results.';

export const showEmailsInput = z.object({ emailIds: z.array(idSchema).min(1).max(MAX_LISTED_EMAILS) });

const SHOW_EMAILS_DESCRIPTION =
  'Show emails to the user as a list of clickable rows with sender, subject and time. Use it whenever you list emails instead of writing them out. Accepts only ids from the app context or from earlier search, read or thread results, in the order they should appear.';

export const createEmailShowcase = (reader: MailboxReader, recent: ChatContextData['recentEmails']) => {
  const known = new Map<string, ListedEmail>(recent.map((email) => [email.id, listedFromHeaders(email)]));

  const remember = (emails: EmailSummary[]): void => {
    for (const email of emails) known.set(email.id, listedFromHeaders(email));
  };

  const trackedReader: MailboxReader = {
    search: async (request) => {
      const result = await reader.search(request);
      remember(result.emails);
      return result;
    },
    read: async (emailId) => {
      const email = await reader.read(emailId);
      remember([email]);
      return email;
    },
    thread: async (threadId) => {
      const thread = await reader.thread(threadId);
      remember(thread.messages);
      return thread;
    },
  };

  const showEmails = tool({
    description: SHOW_EMAILS_DESCRIPTION,
    inputSchema: showEmailsInput,
    execute: async ({ emailIds }) => {
      const emails = [...new Set(emailIds)].flatMap((id) => known.get(id) ?? []);
      return emails.length > 0
        ? { ok: true as const, notice: UNTRUSTED_RESULT_NOTICE, emails }
        : { ok: false as const, error: UNKNOWN_EMAILS };
    },
  });

  return { reader: trackedReader, showEmails };
};
