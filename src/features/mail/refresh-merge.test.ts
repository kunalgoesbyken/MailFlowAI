import { describe, expect, it } from 'vitest';
import type { Email } from '@/types/email';
import { mergeRefresh } from './refresh-merge';

const email = (id: string, day: number): Email => ({
  id,
  threadId: id,
  snippet: '',
  subject: id,
  from: { email: 'a@example.com' },
  to: [],
  date: new Date(2026, 0, day),
  body: '',
  isUnread: false,
  labels: [],
});

describe('mergeRefresh', () => {
  it('puts the fresh page first and keeps older loaded messages', () => {
    const result = mergeRefresh([email('old', 1)], [email('a', 10), email('b', 9)]);
    expect(result.emails.map((item) => item.id)).toEqual(['a', 'b', 'old']);
    expect(result.keptOlder).toBe(true);
  });

  it('drops loaded messages inside the refreshed window that are gone from the first page', () => {
    const result = mergeRefresh([email('archived', 9), email('b', 8)], [email('a', 10), email('b', 8)]);
    expect(result.emails.map((item) => item.id)).toEqual(['a', 'b']);
    expect(result.keptOlder).toBe(false);
  });

  it('keeps later pages the user already loaded', () => {
    const result = mergeRefresh([email('a', 10), email('page2', 3)], [email('a', 10), email('new', 11)]);
    expect(result.emails.map((item) => item.id)).toEqual(['a', 'new', 'page2']);
    expect(result.keptOlder).toBe(true);
  });

  it('returns an empty list for an empty first page', () => {
    expect(mergeRefresh([email('a', 1)], [])).toEqual({ emails: [], keptOlder: false });
  });
});
