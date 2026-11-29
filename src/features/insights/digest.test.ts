import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computeInsights } from './compute';
import { buildDigestRequest, requestDigest } from './digest';
import { HOUR_MS } from './format';
import { DIGEST_LIMITS } from './limits';
import { insightsSnapshot, messageRecord } from './test-fixtures';
import type { DigestResponse, MessageRecord } from './types';

const aiPost = vi.fn();

vi.mock('@/lib/ai-client', () => ({ aiPost: (...args: unknown[]) => aiPost(...args) }));

const asOf = new Date(2026, 10, 27, 12).getTime();

const from = (senderEmail: string, senderName: string, count: number, extra: Partial<MessageRecord> = {}): MessageRecord[] =>
  Array.from({ length: count }, (_, index) =>
    messageRecord({ senderEmail, senderName, dateMs: asOf - (index + 1) * HOUR_MS, ...extra })
  );

const mailbox = () =>
  computeInsights(
    insightsSnapshot(
      [
        ...from('news@list.io', 'Daily News', 5, { newsletter: true, unread: true }),
        ...from('boss@work.io', 'Kim', 4),
        ...from('alerts@bank.io', 'alerts@bank.io', 3),
      ],
      asOf,
      { counts: { mailboxTotal: 12, inboxTotal: 12, inboxUnread: 12 } }
    )
  );

describe('buildDigestRequest', () => {
  it('sends aggregates and short sender names, never addresses', () => {
    const { request, senders } = buildDigestRequest(mailbox(), 'fr-FR');
    const payload = JSON.stringify(request);

    expect(request).toMatchObject({ locale: 'fr-FR', inboxUnread: 12, received: 12, sent: 0 });
    expect(request.senders.map((sender) => sender.name)).toEqual(['Daily News', 'Kim', 'bank.io']);
    expect(payload).not.toContain('@');
    expect(senders.get(request.senders[1].id)?.email).toBe('boss@work.io');
  });

  it('truncates long names by characters without splitting emoji', () => {
    const name = '📬'.repeat(DIGEST_LIMITS.maxSenderNameChars + 5);
    const insights = computeInsights(insightsSnapshot(from('a@b.io', name, 2), asOf));
    const [sender] = buildDigestRequest(insights, 'en').request.senders;
    expect(Array.from(sender.name)).toHaveLength(DIGEST_LIMITS.maxSenderNameChars);
    expect(sender.name).toBe('📬'.repeat(DIGEST_LIMITS.maxSenderNameChars));
  });

  it('caps the number of senders', () => {
    const records = Array.from({ length: DIGEST_LIMITS.maxSenders + 4 }, (_, index) => from(`s${index}@x.io`, `S${index}`, 2)).flat();
    const insights = computeInsights(insightsSnapshot(records, asOf));
    expect(buildDigestRequest(insights, 'en').request.senders.length).toBeLessThanOrEqual(DIGEST_LIMITS.maxSenders);
  });
});

describe('requestDigest', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', { language: 'de-DE' });
  });

  const respond = (response: DigestResponse) => aiPost.mockResolvedValueOnce(response);

  it('maps AI suggestions to real senders and posts only the digest request', async () => {
    const insights = mailbox();
    const { request } = buildDigestRequest(insights, 'de-DE');
    const [news, boss] = request.senders;
    respond({
      summary: 'Ruhige Woche.',
      suggestions: [
        { kind: 'unsubscribe', senderId: news.id, reason: 'Nie gelesen.' },
        { kind: 'rule', senderId: boss.id, reason: 'Viele Mails.' },
        { kind: 'snooze', senderId: null, reason: 'Rückstand.' },
      ],
    });

    const digest = await requestDigest(insights, new AbortController().signal);

    expect(aiPost).toHaveBeenCalledWith('/api/ai/insights', request, expect.any(AbortSignal));
    expect(digest.summary).toBe('Ruhige Woche.');
    expect(digest.suggestions.map((suggestion) => [suggestion.kind, suggestion.senderEmail, suggestion.reason])).toEqual([
      ['unsubscribe', 'news@list.io', 'Nie gelesen.'],
      ['rule', 'boss@work.io', 'Viele Mails.'],
      ['snooze', null, 'Rückstand.'],
    ]);
    expect(digest.basedOnFetchedAt).toBe(asOf);
  });

  it('drops suggestions that do not fit the data and fills up with local ones', async () => {
    const insights = mailbox();
    const { request } = buildDigestRequest(insights, 'de-DE');
    const boss = request.senders[1];
    respond({
      summary: 'x',
      suggestions: [
        { kind: 'unsubscribe', senderId: boss.id, reason: 'Not a newsletter.' },
        { kind: 'rule', senderId: null, reason: 'No sender.' },
      ],
    });

    const { suggestions } = await requestDigest(insights, new AbortController().signal);

    expect(suggestions).toHaveLength(DIGEST_LIMITS.suggestions);
    expect(suggestions.map((suggestion) => [suggestion.kind, suggestion.senderEmail])).toEqual([
      ['unsubscribe', 'news@list.io'],
      ['rule', 'boss@work.io'],
      ['snooze', null],
    ]);
  });
});
