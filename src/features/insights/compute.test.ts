import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { computeInsights } from './compute';
import { DAY_MS, HOUR_MS } from './format';
import { VOLUME_DAYS } from './limits';
import { insightsSnapshot, messageRecord } from './test-fixtures';
import type { MessageRecord } from './types';

const MINUTE_MS = 60 * 1000;

const snapshot = (records: MessageRecord[], fetchedAt: number, complete = true) =>
  insightsSnapshot(records, fetchedAt, { complete });

describe('computeInsights per day buckets', () => {
  const originalZone = process.env.TZ;

  beforeEach(() => {
    process.env.TZ = 'Asia/Kolkata';
  });

  afterEach(() => {
    process.env.TZ = originalZone;
  });

  it('buckets by the local calendar day, not the UTC day', () => {
    const asOf = Date.UTC(2026, 10, 27, 12, 0);
    const lateEveningUtc = Date.UTC(2026, 10, 26, 20, 0);
    const insights = computeInsights(snapshot([messageRecord({ dateMs: lateEveningUtc })], asOf));

    const today = insights.days[insights.days.length - 1];
    expect(insights.days).toHaveLength(VOLUME_DAYS);
    expect(new Date(today.startMs).getDate()).toBe(27);
    expect(today.received).toBe(1);
    expect(insights.days[insights.days.length - 2].received).toBe(0);
  });

  it('counts the hour of day in the local zone', () => {
    const asOf = Date.UTC(2026, 10, 27, 12, 0);
    const insights = computeInsights(snapshot([messageRecord({ dateMs: Date.UTC(2026, 10, 27, 3, 45) })], asOf));
    expect(insights.peakHour).toBe(9);
    expect(insights.hours[9]).toBe(1);
  });
});

describe('computeInsights coverage', () => {
  const asOf = new Date(2026, 10, 27, 12).getTime();

  it('marks days older than an incomplete scan as not covered', () => {
    const oldest = asOf - 3 * DAY_MS;
    const insights = computeInsights(snapshot([messageRecord({ dateMs: oldest }), messageRecord({ dateMs: asOf - HOUR_MS })], asOf, false));
    const covered = insights.days.filter((day) => day.covered);
    expect(covered.length).toBeGreaterThanOrEqual(3);
    expect(covered.length).toBeLessThan(VOLUME_DAYS);
    expect(covered.every((day) => day.startMs > oldest)).toBe(true);
    expect(insights.week.coveredDays).toBe(3);
    expect(insights.week.previousReceived).toBeNull();
  });

  it('covers every day and both weeks when the scan is complete', () => {
    const insights = computeInsights(
      snapshot([messageRecord({ dateMs: asOf - DAY_MS }), messageRecord({ dateMs: asOf - 8 * DAY_MS }), messageRecord({ dateMs: asOf - 9 * DAY_MS, sent: true })], asOf)
    );
    expect(insights.days.every((day) => day.covered)).toBe(true);
    expect(insights.week).toEqual({ coveredDays: 7, received: 1, sent: 0, previousReceived: 1, previousSent: 1 });
  });
});

describe('computeInsights reply time', () => {
  const asOf = new Date(2026, 10, 27, 12).getTime();

  it('measures from the latest incoming message to the next reply in the same thread', () => {
    const start = asOf - 10 * DAY_MS;
    const records = [
      messageRecord({ threadId: 'a', dateMs: start }),
      messageRecord({ threadId: 'a', dateMs: start + 30 * MINUTE_MS }),
      messageRecord({ threadId: 'a', dateMs: start + 90 * MINUTE_MS, sent: true }),
      messageRecord({ threadId: 'a', dateMs: start + 100 * MINUTE_MS, sent: true }),
      messageRecord({ threadId: 'b', dateMs: start, senderEmail: 'bob@y.io' }),
      messageRecord({ threadId: 'b', dateMs: start + 4 * HOUR_MS, sent: true }),
      messageRecord({ threadId: 'c', dateMs: start + HOUR_MS, sent: true }),
    ];
    const insights = computeInsights(snapshot(records, asOf));
    expect(insights.replies).toBe(2);
    expect(insights.medianReplyMs).toBe((60 * MINUTE_MS + 4 * HOUR_MS) / 2);
  });

  it('has no median when the owner never replied', () => {
    const insights = computeInsights(snapshot([messageRecord({ dateMs: asOf - HOUR_MS })], asOf));
    expect(insights.medianReplyMs).toBeNull();
    expect(insights.replies).toBe(0);
  });
});

describe('computeInsights senders and backlog', () => {
  const asOf = new Date(2026, 10, 27, 12).getTime();

  it('ranks senders by volume with their read share and newsletter flag', () => {
    const records = [
      messageRecord({ senderEmail: 'news@list.io', senderName: 'News', newsletter: true, unread: true, dateMs: asOf - DAY_MS }),
      messageRecord({ senderEmail: 'news@list.io', senderName: 'News Weekly', newsletter: true, dateMs: asOf - HOUR_MS }),
      messageRecord({ senderEmail: 'ann@x.io', dateMs: asOf - HOUR_MS }),
      messageRecord({ senderEmail: 'unknown sender', dateMs: asOf - HOUR_MS }),
      messageRecord({ sent: true, senderEmail: 'me@x.io', dateMs: asOf - HOUR_MS }),
    ];
    const insights = computeInsights(snapshot(records, asOf));
    expect(insights.topSenders.map((sender) => [sender.email, sender.count, sender.readPercent])).toEqual([
      ['news@list.io', 2, 50],
      ['ann@x.io', 1, 100],
    ]);
    expect(insights.topSenders[0].name).toBe('News Weekly');
    expect(insights.topNewsletters.map((sender) => sender.email)).toEqual(['news@list.io']);
    expect(insights.newsletterShare).toBe(50);
    expect(insights.newsletterReadPercent).toBe(50);
    expect(insights.received).toBe(4);
    expect(insights.sent).toBe(1);
  });

  it('groups plus-addressed and differently cased variants of one sender', () => {
    const records = [
      messageRecord({ senderEmail: 'billing+eu@shop.io', senderName: 'Shop EU', dateMs: asOf - DAY_MS }),
      messageRecord({ senderEmail: 'billing@shop.io', senderName: 'Shop', dateMs: asOf - HOUR_MS }),
      messageRecord({ senderEmail: 'ann@x.io', dateMs: asOf - HOUR_MS }),
    ];
    const [top] = computeInsights(snapshot(records, asOf)).topSenders;
    expect(top).toMatchObject({ email: 'billing@shop.io', name: 'Shop', count: 2 });
  });

  it('sorts unread inbox mail into age buckets', () => {
    const records = [
      messageRecord({ unread: true, dateMs: asOf - HOUR_MS }),
      messageRecord({ unread: true, dateMs: asOf - 3 * DAY_MS }),
      messageRecord({ unread: true, dateMs: asOf - 40 * DAY_MS }),
      messageRecord({ unread: true, dateMs: asOf - 400 * DAY_MS }),
      messageRecord({ unread: true, inInbox: false, dateMs: asOf - HOUR_MS }),
    ];
    const insights = computeInsights(snapshot(records, asOf));
    expect(insights.ageBuckets.map((bucket) => bucket.count)).toEqual([1, 1, 0, 1, 0, 1]);
    expect(insights.sampledUnread).toBe(4);
    expect(insights.unreadOlderThanMonth).toBe(2);
  });
});
