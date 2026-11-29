import type { InsightsSnapshot, MessageRecord } from './types';

let sequence = 0;

export const messageRecord = (overrides: Partial<MessageRecord>): MessageRecord => ({
  id: `m${++sequence}`,
  threadId: 't',
  dateMs: 0,
  sent: false,
  inInbox: true,
  unread: false,
  newsletter: false,
  senderEmail: 'ann@x.io',
  senderName: 'Ann',
  ...overrides,
});

export const insightsSnapshot = (
  records: MessageRecord[],
  fetchedAt: number,
  overrides: Partial<InsightsSnapshot> = {}
): InsightsSnapshot => ({
  version: 1,
  account: 'me@x.io',
  fetchedAt,
  requested: records.length,
  complete: true,
  failed: 0,
  counts: { mailboxTotal: records.length, inboxTotal: records.length, inboxUnread: 0 },
  records,
  digest: null,
  ...overrides,
});
