import { tool } from 'ai';
import { z } from 'zod';
import { UNTRUSTED_RESULT_NOTICE } from '@/lib/prompt';
import { EMPTY_FILTERS } from '@/services/mail/search/empty-filters';
import { SEARCH_LIMITS, normalizeFilters, searchFiltersShape } from '@/services/mail/search/filters';
import { CHAT_LIMITS } from './limits';
import { MailboxReadError, READ_LIMITS, type MailboxReader } from './mailbox-reader';

export const idSchema = z.string().trim().min(1).max(CHAT_LIMITS.idChars);

const terms = (description: string) =>
  z
    .array(z.string().trim().min(1).max(SEARCH_LIMITS.maxTermChars))
    .max(SEARCH_LIMITS.maxTermsPerField)
    .optional()
    .describe(description);

const isoDate = (description: string) => z.string().date().optional().describe(description);

const { hasAttachment, folder, status } = searchFiltersShape.shape;

export const searchInput = z
  .object({
    from: terms('Sender names, email addresses or domains such as acme.com.'),
    to: terms('Recipient names, email addresses or domains.'),
    subject: terms('Words that must appear in the subject line.'),
    words: terms('Words or exact phrases the message must contain anywhere.'),
    status: status.max(status.element.options.length).optional(),
    after: isoDate('Start date as YYYY-MM-DD, inclusive.'),
    before: isoDate('End date as YYYY-MM-DD, exclusive (the day after the last day wanted).'),
    hasAttachment: hasAttachment.optional(),
    folder: folder.optional(),
    excludeAutomated: z
      .boolean()
      .optional()
      .describe('True to leave out promotions and social mail such as newsletters and marketing.'),
    max: z.number().int().min(1).max(READ_LIMITS.maxResults).optional(),
  })
  .strict();

const success = <T>(data: T) => ({ ok: true as const, notice: UNTRUSTED_RESULT_NOTICE, data });
const failure = (error: string) => ({ ok: false as const, error });

export const createReadTools = (reader: MailboxReader) => {
  let remainingCalls = READ_LIMITS.callsPerRequest;

  const run = async <T>(lookup: () => Promise<T>) => {
    if (remainingCalls <= 0) return failure('Too many mailbox lookups in one request');
    remainingCalls -= 1;
    try {
      return success(await lookup());
    } catch (error) {
      return failure(error instanceof MailboxReadError ? error.message : 'Mailbox request failed');
    }
  };

  return {
    searchEmails: tool({
      description:
        'Search the whole mailbox with structured filters. Every filter is optional and all given filters must match. Text filters hold plain words, names or addresses, never search operators. Returns id, threadId, sender, subject, date and snippet for the newest matches, and ignoredFilters naming any filter the mailbox could not apply.',
      inputSchema: searchInput,
      execute: ({ max, excludeAutomated, ...criteria }) =>
        run(() =>
          reader.search({
            filters: normalizeFilters({ ...EMPTY_FILTERS, ...criteria }, []),
            excludeAutomated: excludeAutomated ?? false,
            max: max ?? READ_LIMITS.defaultResults,
          })
        ),
    }),
    readEmail: tool({
      description:
        'Read one email by id as plain text with its From, To, Subject and Date headers and its threadId. Long bodies are truncated.',
      inputSchema: z.object({ emailId: idSchema }),
      execute: ({ emailId }) => run(() => reader.read(emailId)),
    }),
    getThread: tool({
      description:
        'Read the most recent messages of a conversation by threadId, oldest first. Use the threadId returned by searchEmails or readEmail.',
      inputSchema: z.object({ threadId: idSchema }),
      execute: ({ threadId }) => run(() => reader.thread(threadId)),
    }),
  };
};
