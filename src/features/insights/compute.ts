import { senderKey } from '@/features/cleanup/sender-key';
import { addLocalDays, startOfLocalDay } from '@/lib/local-date';
import { DAY_MS } from '@/lib/time';
import { HOURS_PER_DAY } from './format';
import { DIGEST_DAYS, TOP_SENDERS, UNKNOWN_SENDER, VOLUME_DAYS } from './limits';
import type { InsightsSnapshot, MessageRecord } from './types';

const PERCENT = 100;

export type DayPoint = { startMs: number; received: number; sent: number; covered: boolean };

export type SenderRow = {
  email: string;
  name: string;
  count: number;
  readPercent: number;
  newsletter: boolean;
};

type AgeBucket = { label: string; count: number };

type WeekStats = {
  coveredDays: number;
  received: number;
  sent: number;
  previousReceived: number | null;
  previousSent: number | null;
};

export type Insights = {
  asOf: number;
  complete: boolean;
  sampleSize: number;
  received: number;
  sent: number;
  oldestMs: number | null;
  days: DayPoint[];
  topSenders: SenderRow[];
  topNewsletters: SenderRow[];
  newsletterShare: number | null;
  newsletterReadPercent: number | null;
  inboxUnread: number;
  sampledUnread: number;
  ageBuckets: AgeBucket[];
  unreadOlderThanMonth: number;
  medianReplyMs: number | null;
  replies: number;
  hours: number[];
  peakHour: number | null;
  week: WeekStats;
};

const MONTH_MS = 30 * DAY_MS;

const AGE_BUCKETS = [
  { label: 'Under a day', maxMs: DAY_MS },
  { label: '1 to 7 days', maxMs: 7 * DAY_MS },
  { label: '1 to 4 weeks', maxMs: MONTH_MS },
  { label: '1 to 3 months', maxMs: 3 * MONTH_MS },
  { label: '3 to 12 months', maxMs: 365 * DAY_MS },
  { label: 'Over a year', maxMs: Number.POSITIVE_INFINITY },
] as const;

const hasDate = (record: MessageRecord): boolean => record.dateMs > 0;

export const percent = (part: number, whole: number): number | null =>
  whole > 0 ? Math.round((part / whole) * PERCENT) : null;

const median = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const buildDays = (records: MessageRecord[], asOf: number, isCovered: (startMs: number) => boolean): DayPoint[] => {
  const first = addLocalDays(startOfLocalDay(asOf), -(VOLUME_DAYS - 1));
  const days: DayPoint[] = [];
  const index = new Map<number, DayPoint>();
  for (let offset = 0; offset < VOLUME_DAYS; offset += 1) {
    const startMs = addLocalDays(first, offset).getTime();
    const point = { startMs, received: 0, sent: 0, covered: isCovered(startMs) };
    days.push(point);
    index.set(startMs, point);
  }
  for (const record of records) {
    if (!hasDate(record)) continue;
    const point = index.get(startOfLocalDay(record.dateMs).getTime());
    if (!point) continue;
    if (record.sent) point.sent += 1;
    else point.received += 1;
  }
  return days;
};

const groupSenders = (received: MessageRecord[]): SenderRow[] => {
  const groups = new Map<string, { row: SenderRow; read: number; latestMs: number }>();
  for (const record of received) {
    if (record.senderEmail === UNKNOWN_SENDER) continue;
    const key = senderKey(record.senderEmail);
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        row: { email: record.senderEmail, name: record.senderName, count: 1, readPercent: 0, newsletter: record.newsletter },
        read: record.unread ? 0 : 1,
        latestMs: record.dateMs,
      });
      continue;
    }
    group.row.count += 1;
    group.row.newsletter ||= record.newsletter;
    if (!record.unread) group.read += 1;
    if (record.dateMs >= group.latestMs) {
      group.latestMs = record.dateMs;
      group.row.email = record.senderEmail;
      group.row.name = record.senderName;
    }
  }
  return [...groups.values()]
    .map(({ row, read }) => ({ ...row, readPercent: percent(read, row.count) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.email.localeCompare(b.email));
};

const replyDelays = (records: MessageRecord[]): number[] => {
  const threads = new Map<string, MessageRecord[]>();
  for (const record of records) {
    if (!hasDate(record)) continue;
    const thread = threads.get(record.threadId);
    if (thread) thread.push(record);
    else threads.set(record.threadId, [record]);
  }
  const delays: number[] = [];
  for (const thread of threads.values()) {
    thread.sort((a, b) => a.dateMs - b.dateMs);
    for (let i = 1; i < thread.length; i += 1) {
      const previous = thread[i - 1];
      const current = thread[i];
      const delay = current.dateMs - previous.dateMs;
      if (current.sent && !previous.sent && delay > 0) delays.push(delay);
    }
  }
  return delays;
};

const countInWindow = (records: MessageRecord[], fromMs: number, toMs: number) => {
  let received = 0;
  let sent = 0;
  for (const record of records) {
    if (record.dateMs <= fromMs || record.dateMs > toMs) continue;
    if (record.sent) sent += 1;
    else received += 1;
  }
  return { received, sent };
};

const buildWeek = (records: MessageRecord[], asOf: number, coveredFrom: number): WeekStats => {
  const weekMs = DIGEST_DAYS * DAY_MS;
  const current = countInWindow(records, asOf - weekMs, asOf);
  const previous = countInWindow(records, asOf - 2 * weekMs, asOf - weekMs);
  const previousCovered = coveredFrom <= asOf - 2 * weekMs;
  return {
    coveredDays: Math.max(0, Math.min(DIGEST_DAYS, Math.floor((asOf - coveredFrom) / DAY_MS))),
    received: current.received,
    sent: current.sent,
    previousReceived: previousCovered ? previous.received : null,
    previousSent: previousCovered ? previous.sent : null,
  };
};

export const computeInsights = (snapshot: InsightsSnapshot): Insights => {
  const { records, fetchedAt: asOf, complete } = snapshot;
  const dated = records.filter(hasDate);
  const oldestMs = dated.length > 0 ? Math.min(...dated.map((record) => record.dateMs)) : null;
  const coveredFrom = complete ? Number.NEGATIVE_INFINITY : (oldestMs ?? asOf);

  const received = records.filter((record) => !record.sent);
  const senders = groupSenders(received);
  const newsletterMessages = received.filter((record) => record.newsletter);

  const unread = received.filter((record) => record.inInbox && record.unread && hasDate(record));
  const ageBuckets = AGE_BUCKETS.map(({ label }) => ({ label, count: 0 }));
  for (const record of unread) {
    const age = Math.max(0, asOf - record.dateMs);
    ageBuckets[AGE_BUCKETS.findIndex(({ maxMs }) => age < maxMs)].count += 1;
  }

  const hours = new Array<number>(HOURS_PER_DAY).fill(0);
  for (const record of received) {
    if (hasDate(record)) hours[new Date(record.dateMs).getHours()] += 1;
  }

  const delays = replyDelays(records);
  const peakCount = Math.max(...hours);

  return {
    asOf,
    complete,
    sampleSize: records.length,
    received: received.length,
    sent: records.length - received.length,
    oldestMs,
    days: buildDays(records, asOf, (startMs) => startMs > coveredFrom),
    topSenders: senders.slice(0, TOP_SENDERS),
    topNewsletters: senders.filter((sender) => sender.newsletter).slice(0, TOP_SENDERS),
    newsletterShare: percent(newsletterMessages.length, received.length),
    newsletterReadPercent: percent(newsletterMessages.filter((record) => !record.unread).length, newsletterMessages.length),
    inboxUnread: snapshot.counts.inboxUnread,
    sampledUnread: unread.length,
    ageBuckets,
    unreadOlderThanMonth: unread.filter((record) => asOf - record.dateMs >= MONTH_MS).length,
    medianReplyMs: median(delays),
    replies: delays.length,
    hours,
    peakHour: peakCount > 0 ? hours.indexOf(peakCount) : null,
    week: buildWeek(records, asOf, coveredFrom),
  };
};
