import { describe, expect, it } from 'vitest';
import { HttpError } from '@/lib/chat-guard';
import { DIGEST_LIMITS } from './limits';
import { parseDigestRequest, sanitizeDigest } from './server';

const request = (overrides: Record<string, unknown> = {}) => ({
  locale: 'en-US',
  days: 7,
  received: 10,
  sent: 2,
  previousReceived: null,
  previousSent: null,
  inboxUnread: 4,
  unreadOlderThanMonth: 1,
  medianReplyMinutes: 30,
  replies: 3,
  busiestHour: 9,
  newsletterReadPercent: 20,
  senders: [
    { id: 's1', name: 'News', count: 5, readPercent: 0, newsletter: true },
    { id: 's2', name: 'Kim', count: 3, readPercent: 100, newsletter: false },
  ],
  ...overrides,
});

const rejects = (body: unknown) => expect(() => parseDigestRequest(body)).toThrow(HttpError);

describe('parseDigestRequest', () => {
  it('accepts aggregate stats and canonicalises the locale', () => {
    expect(parseDigestRequest(request({ locale: 'pt-br' })).locale).toBe('pt-BR');
  });

  it.each([['not a locale'], [''], ['x'.repeat(DIGEST_LIMITS.maxLocaleChars + 1)]])('rejects the locale %j', (locale) => {
    rejects(request({ locale }));
  });

  it('rejects missing fields, out of range numbers and too many senders', () => {
    rejects(request({ locale: undefined }));
    rejects(request({ busiestHour: 24 }));
    rejects(request({ received: -1 }));
    rejects(request({ senders: Array.from({ length: DIGEST_LIMITS.maxSenders + 1 }, (_, index) => ({ id: `s${index}`, name: 'a', count: 1, readPercent: 0, newsletter: false })) }));
  });

  it('drops duplicate sender ids and strips control characters from names', () => {
    const parsed = parseDigestRequest(
      request({
        senders: [
          { id: 's1', name: 'News\u0000\u202E', count: 5, readPercent: 0, newsletter: true },
          { id: 's1', name: 'Again', count: 1, readPercent: 0, newsletter: false },
        ],
      })
    );
    expect(parsed.senders).toEqual([{ id: 's1', name: 'News', count: 5, readPercent: 0, newsletter: true }]);
  });
});

describe('sanitizeDigest', () => {
  it('forgets unknown sender ids, drops empty reasons and keeps at most the suggestion limit', () => {
    const parsed = parseDigestRequest(request());
    const digest = sanitizeDigest(
      {
        summary: 'Fine.',
        suggestions: [
          { kind: 'rule', senderId: 's9', reason: 'Made up sender.' },
          { kind: 'snooze', senderId: null, reason: '   ' },
          { kind: 'unsubscribe', senderId: 's1', reason: 'Never opened.' },
          { kind: 'rule', senderId: 's2', reason: 'Busy.' },
          { kind: 'snooze', senderId: null, reason: 'Backlog.' },
        ],
      },
      parsed
    );
    expect(digest.suggestions).toEqual([
      { kind: 'rule', senderId: null, reason: 'Made up sender.' },
      { kind: 'unsubscribe', senderId: 's1', reason: 'Never opened.' },
      { kind: 'rule', senderId: 's2', reason: 'Busy.' },
    ]);
  });
});
