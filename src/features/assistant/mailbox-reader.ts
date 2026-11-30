import type { SearchField, SearchFilters } from '@/services/mail/search/filters';

export const READ_LIMITS = {
  defaultResults: 5,
  maxResults: 10,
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

export class MailboxReadError extends Error {}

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

export type MailboxSearch = { filters: SearchFilters; excludeAutomated: boolean; max: number };

export type MailboxSearchResult = { emails: EmailSummary[]; ignoredFilters: SearchField[] };

export type MailboxReader = {
  search: (request: MailboxSearch) => Promise<MailboxSearchResult>;
  read: (emailId: string) => Promise<EmailContent>;
  thread: (threadId: string) => Promise<ThreadContent>;
};
