import type { SUGGESTION_KINDS } from './limits';

export type MessageRecord = {
  id: string;
  threadId: string;
  dateMs: number;
  sent: boolean;
  inInbox: boolean;
  unread: boolean;
  newsletter: boolean;
  senderEmail: string;
  senderName: string;
};

export type MailboxCounts = {
  mailboxTotal: number;
  inboxTotal: number;
  inboxUnread: number;
};

export type SuggestionKind = (typeof SUGGESTION_KINDS)[number];

export type Suggestion = {
  kind: SuggestionKind;
  title: string;
  reason: string;
  senderEmail: string | null;
  senderName: string | null;
};

export type WeeklyDigest = {
  summary: string;
  suggestions: Suggestion[];
  generatedAt: number;
  basedOnFetchedAt: number;
};

export type InsightsSnapshot = {
  version: number;
  account: string;
  fetchedAt: number;
  requested: number;
  complete: boolean;
  failed: number;
  counts: MailboxCounts;
  records: MessageRecord[];
  digest: WeeklyDigest | null;
};

export type ScanPhase = 'counting' | 'listing' | 'reading';

export type ScanProgress = { phase: ScanPhase; done: number; total: number; failed: number };

export type DigestSender = { id: string; name: string; count: number; readPercent: number; newsletter: boolean };

export type DigestRequest = {
  locale: string;
  days: number;
  received: number;
  sent: number;
  previousReceived: number | null;
  previousSent: number | null;
  inboxUnread: number;
  unreadOlderThanMonth: number;
  medianReplyMinutes: number | null;
  replies: number;
  busiestHour: number | null;
  newsletterReadPercent: number | null;
  senders: DigestSender[];
};

export type DigestSuggestionOutput = {
  kind: SuggestionKind;
  senderId: string | null;
  reason: string;
};

export type DigestResponse = { summary: string; suggestions: DigestSuggestionOutput[] };
