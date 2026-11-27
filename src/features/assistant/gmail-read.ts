import { GMAIL_API_BASE } from '@/services/gmail/types';
import { parseMessage } from '@/services/gmail/parsers';
import type { GmailMessage } from '@/types/email';
import { htmlToText, sanitizeLine, sanitizeText } from './sanitize';

export const READ_LIMITS = {
  defaultResults: 5,
  maxResults: 10,
  maxQueryChars: 300,
  callsPerRequest: 8,
  snippetChars: 160,
  headerChars: 200,
  dateChars: 64,
  recipientChars: 300,
  bodyChars: 3000,
  threadMessages: 8,
  threadBodyChars: 1200,
  timeoutMs: 8000,
} as const;

const SUMMARY_HEADERS = ['From', 'Subject', 'Date'];

const STATUS_MESSAGES = new Map<number, string>([
  [401, 'Gmail denied access. The user may need to sign in again.'],
  [403, 'Gmail denied access. The user may need to sign in again.'],
  [404, 'Email not found'],
  [429, 'Gmail is rate limiting requests. Try again shortly.'],
]);

export class GmailReadError extends Error {}

export type EmailSummary = {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  isUnread: boolean;
};

export type EmailContent = EmailSummary & {
  to: string;
  body: string;
};

export type ThreadContent = {
  totalMessages: number;
  omittedOlderMessages: number;
  messages: EmailContent[];
};

type MessageList = { messages?: { id: string }[] };
type ThreadResponse = { messages?: GmailMessage[] };

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

const gmailGet = async <T>(fetcher: Fetcher, token: string, path: string, params?: URLSearchParams): Promise<T> => {
  let response: Response;
  try {
    const query = params ? `?${params}` : '';
    response = await fetcher(`${GMAIL_API_BASE}/users/me/${path}${query}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(READ_LIMITS.timeoutMs),
    });
  } catch {
    throw new GmailReadError('Gmail request failed');
  }
  if (!response.ok) {
    throw new GmailReadError(STATUS_MESSAGES.get(response.status) ?? 'Gmail request failed');
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new GmailReadError('Gmail request failed');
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

const toContent = (message: GmailMessage, bodyChars: number): EmailContent => {
  const { body, bodyIsHtml } = parseMessage(message);
  return {
    ...toSummary(message),
    to: sanitizeLine(headerOf(message, 'To'), READ_LIMITS.recipientChars),
    body: sanitizeText(bodyIsHtml ? htmlToText(body) : body, bodyChars),
  };
};

export const createMailboxReader = (token: string, fetcher: Fetcher = fetch) => ({
  search: async (query: string, max: number): Promise<EmailSummary[]> => {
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
    return found.map((result) => toSummary(result.value));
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

export type MailboxReader = ReturnType<typeof createMailboxReader>;
