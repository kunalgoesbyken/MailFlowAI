import { GMAIL_API_BASE } from '@/services/gmail/types';
import { parseMessage } from '@/services/gmail/parsers';
import { compileGmail } from '@/services/mail/gmail/search';
import type { SearchCompilation } from '@/services/mail/search/compilation';
import type { GmailMessage } from '@/types/email';
import {
  MailboxReadError,
  READ_LIMITS,
  type EmailContent,
  type EmailSummary,
  type MailboxReader,
  type MailboxSearch,
  type ThreadContent,
} from './mailbox-reader';
import { htmlToText, sanitizeLine, sanitizeText } from './sanitize';

const AUTOMATED_EXCLUSION = '-category:promotions -category:social';

const SUMMARY_HEADERS = ['From', 'Subject', 'Date'];

const STATUS_MESSAGES = new Map<number, string>([
  [401, 'Gmail denied access. The user may need to sign in again.'],
  [403, 'Gmail denied access. The user may need to sign in again.'],
  [404, 'Email not found'],
  [429, 'Gmail is rate limiting requests. Try again shortly.'],
]);

type MessageList = { messages?: { id: string }[] };
type ThreadResponse = { messages?: GmailMessage[] };

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

const gmailGet = async <T>(fetcher: Fetcher, token: string, path: string, params?: URLSearchParams): Promise<T> => {
  let response: Response;
  try {
    const query = params ? `?${params}` : '';
    response = await fetcher(`${GMAIL_API_BASE}/users/me/${path}${query}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(READ_LIMITS.timeoutMs),
    });
  } catch {
    throw new MailboxReadError('Gmail request failed');
  }
  if (!response.ok) {
    throw new MailboxReadError(STATUS_MESSAGES.get(response.status) ?? 'Gmail request failed');
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new MailboxReadError('Gmail request failed');
  }
};

const headerOf = (message: GmailMessage, name: string): string =>
  message.payload?.headers?.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value ?? '';

const toSummary = (message: GmailMessage): EmailSummary => ({
  id: message.id,
  threadId: message.threadId,
  from: sanitizeLine(headerOf(message, 'From'), READ_LIMITS.headerChars),
  subject: sanitizeLine(headerOf(message, 'Subject'), READ_LIMITS.headerChars),
  date: sanitizeLine(headerOf(message, 'Date'), READ_LIMITS.dateChars),
  snippet: sanitizeLine(message.snippet, READ_LIMITS.snippetChars),
  isUnread: message.labelIds?.includes('UNREAD') ?? false,
});

const toQuery = ({ filters, excludeAutomated }: MailboxSearch): SearchCompilation<string> => {
  const { query, ignored } = compileGmail(filters);
  return { query: [query, excludeAutomated ? AUTOMATED_EXCLUSION : ''].filter(Boolean).join(' '), ignored };
};

const toContent = (message: GmailMessage, bodyChars: number): EmailContent => {
  const { body, bodyIsHtml } = parseMessage(message);
  return {
    ...toSummary(message),
    to: sanitizeLine(headerOf(message, 'To'), READ_LIMITS.recipientChars),
    body: sanitizeText(bodyIsHtml ? htmlToText(body) : body, bodyChars),
  };
};

export const createGmailMailboxReader = (token: string, fetcher: Fetcher = fetch): MailboxReader => ({
  search: async (request) => {
    const { max } = request;
    const { query, ignored } = toQuery(request);
    const list = await gmailGet<MessageList>(
      fetcher,
      token,
      'messages',
      new URLSearchParams({ q: query, maxResults: String(max) })
    );
    const params = new URLSearchParams({ format: 'metadata' });
    for (const header of SUMMARY_HEADERS) params.append('metadataHeaders', header);

    const settled = await Promise.allSettled(
      (list.messages ?? []).slice(0, max).map((item) =>
        gmailGet<GmailMessage>(fetcher, token, `messages/${encodeURIComponent(item.id)}`, params)
      )
    );
    const found = settled.filter((result) => result.status === 'fulfilled');
    const failed = settled.find((result) => result.status === 'rejected');
    if (found.length === 0 && failed) throw failed.reason;
    return { emails: found.map((result) => toSummary(result.value)), ignoredFilters: ignored };
  },

  read: async (emailId: string): Promise<EmailContent> => {
    const message = await gmailGet<GmailMessage>(
      fetcher,
      token,
      `messages/${encodeURIComponent(emailId)}`,
      new URLSearchParams({ format: 'full' })
    );
    return toContent(message, READ_LIMITS.bodyChars);
  },

  thread: async (threadId: string): Promise<ThreadContent> => {
    const { messages = [] } = await gmailGet<ThreadResponse>(
      fetcher,
      token,
      `threads/${encodeURIComponent(threadId)}`,
      new URLSearchParams({ format: 'full' })
    );
    const recent = messages.slice(-READ_LIMITS.threadMessages);
    return {
      totalMessages: messages.length,
      omittedOlderMessages: messages.length - recent.length,
      messages: recent.map((message) => toContent(message, READ_LIMITS.threadBodyChars)),
    };
  },
});
