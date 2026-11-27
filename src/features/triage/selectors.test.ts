import { describe, expect, it } from 'vitest';
import type { Email } from '@/types/email';
import { TRIAGE_LIMITS } from './categories';
import type { LabelIndex } from './label-service';
import { buildDigestInput, categoryOf, countByCategory, filterByTab, selectCandidates, toTriageInput } from './selectors';

const index: LabelIndex = new Map([
  ['L1', 'needs-reply'],
  ['L2', 'newsletter'],
  ['L3', 'receipt'],
]);

const email = (id: string, labels: string[] = [], overrides: Partial<Email> = {}): Email => ({
  id,
  threadId: `t-${id}`,
  snippet: `snippet ${id}`,
  subject: `subject ${id}`,
  from: { email: `${id}@x.io`, name: `Name ${id}` },
  to: [],
  date: new Date(2026, 10, 1),
  body: '',
  isUnread: true,
  labels,
  ...overrides,
});

describe('categoryOf', () => {
  it('finds the category of the first known label', () => {
    expect(categoryOf(['INBOX', 'L2'], index)).toBe('newsletter');
    expect(categoryOf(['L3', 'L1'], index)).toBe('receipt');
  });

  it('is null when no label maps to a category', () => {
    expect(categoryOf(['INBOX', 'UNREAD'], index)).toBeNull();
    expect(categoryOf([], index)).toBeNull();
    expect(categoryOf(['L1'], new Map())).toBeNull();
  });
});

describe('selectCandidates', () => {
  it('keeps only uncategorised emails that were not already attempted', () => {
    const emails = [email('a'), email('b', ['L1']), email('c'), email('d')];
    const picked = selectCandidates(emails, index, new Set(['c']));
    expect(picked.map((item) => item.id)).toEqual(['a', 'd']);
  });

  it('returns nothing for an empty mailbox', () => {
    expect(selectCandidates([], index, new Set())).toEqual([]);
  });
});

describe('countByCategory', () => {
  it('counts per category and skips uncategorised emails', () => {
    const counts = countByCategory([email('a', ['L1']), email('b', ['L1']), email('c', ['L2']), email('d')], index);
    expect(Object.fromEntries(counts)).toEqual({ 'needs-reply': 2, newsletter: 1 });
  });
});

describe('filterByTab', () => {
  const emails = [email('a', ['L1']), email('b', ['L2']), email('c')];

  it('returns every email on the all tab', () => {
    expect(filterByTab(emails, 'all', index)).toBe(emails);
  });

  it('returns only the matching category on a category tab', () => {
    expect(filterByTab(emails, 'newsletter', index).map((item) => item.id)).toEqual(['b']);
    expect(filterByTab(emails, 'promo', index)).toEqual([]);
  });
});

describe('toTriageInput', () => {
  it('formats the sender with its name when available', () => {
    expect(toTriageInput(email('a'))).toEqual({
      id: 'a',
      from: 'Name a <a@x.io>',
      subject: 'subject a',
      snippet: 'snippet a',
    });
  });

  it('falls back to the bare address', () => {
    expect(toTriageInput(email('a', [], { from: { email: 'solo@x.io' } })).from).toBe('solo@x.io');
  });
});

describe('buildDigestInput', () => {
  const since = new Date(2026, 10, 10).getTime();
  const dated = (id: string, day: number, labels: string[] = []) => email(id, labels, { date: new Date(2026, 10, day) });

  it('puts waiting replies first, then new mail, newest first, without duplicates', () => {
    const emails = [
      dated('old-reply', 1, ['L1']),
      dated('new-a', 12),
      dated('new-reply', 14, ['L1']),
      dated('new-b', 13),
      dated('old-fyi', 2),
    ];
    const digest = buildDigestInput(emails, index, since);
    expect(digest.map((item) => item.id)).toEqual(['new-reply', 'old-reply', 'new-b', 'new-a']);
    expect(new Set(digest.map((item) => item.id)).size).toBe(digest.length);
    expect(digest.find((item) => item.id === 'old-reply')).toMatchObject({ category: 'needs-reply', isNew: false });
    expect(digest.find((item) => item.id === 'new-a')).toMatchObject({ category: null, isNew: true });
    expect(digest.some((item) => item.id === 'old-fyi')).toBe(false);
  });

  it('caps waiting replies and the overall size', () => {
    const replies = Array.from({ length: TRIAGE_LIMITS.digestWaiting + 10 }, (_, i) => dated(`r${i}`, 1, ['L1']));
    const fresh = Array.from({ length: TRIAGE_LIMITS.maxDigestEmails + 10 }, (_, i) => dated(`n${i}`, 20));
    const digest = buildDigestInput([...replies, ...fresh], index, since);
    expect(digest).toHaveLength(TRIAGE_LIMITS.maxDigestEmails);
    expect(digest.filter((item) => item.category === 'needs-reply')).toHaveLength(TRIAGE_LIMITS.digestWaiting);
  });

  it('does not mutate the caller array', () => {
    const emails = [dated('a', 3), dated('b', 5)];
    buildDigestInput(emails, index, since);
    expect(emails.map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('is empty when nothing is new and nothing awaits a reply', () => {
    expect(buildDigestInput([dated('a', 1)], index, since)).toEqual([]);
  });
});
