import { describe, expect, it } from 'vitest';
import type { Email } from '@/types/email';
import { filterEmails, foldForSearch, sortEmails } from './visible-emails';

const email = (overrides: Partial<Email>): Email => ({
  id: overrides.id ?? 'id',
  threadId: 't',
  snippet: '',
  subject: '',
  from: { email: 'someone@example.com' },
  to: [],
  date: new Date(2026, 0, 1),
  body: '',
  isUnread: false,
  labels: ['INBOX'],
  ...overrides,
});

const ids = (emails: Email[]): string[] => emails.map((item) => item.id);

describe('foldForSearch', () => {
  it('ignores case and accents', () => {
    expect(foldForSearch('Café ÉTÉ')).toBe('cafe ete');
    expect(foldForSearch('İstanbul')).toContain('istanbul');
  });
});

describe('filterEmails', () => {
  const emails = [
    email({ id: 'a', subject: 'Résumé review', from: { email: 'ann@x.io', name: 'Ann Lee' }, isUnread: true }),
    email({ id: 'b', subject: 'Lunch', from: { email: 'bob@y.io', name: 'Bob' }, date: new Date(2026, 0, 10) }),
    email({ id: 'c', subject: '東京 の 会議', from: { email: 'kenji@z.jp', name: '山田 健二' } }),
  ];

  it('matches the query without caring about accents or case', () => {
    expect(ids(filterEmails(emails, { query: 'resume' }))).toEqual(['a']);
    expect(ids(filterEmails(emails, { query: 'RÉSUMÉ' }))).toEqual(['a']);
  });

  it('matches non latin text in subjects and sender names', () => {
    expect(ids(filterEmails(emails, { query: '会議' }))).toEqual(['c']);
    expect(ids(filterEmails(emails, { sender: '山田' }))).toEqual(['c']);
  });

  it('combines sender, unread and date filters', () => {
    expect(ids(filterEmails(emails, { sender: 'ann' }))).toEqual(['a']);
    expect(ids(filterEmails(emails, { isUnread: true }))).toEqual(['a']);
    expect(ids(filterEmails(emails, { isUnread: false }))).toEqual(['b', 'c']);
    expect(ids(filterEmails(emails, { dateFrom: new Date(2026, 0, 5) }))).toEqual(['b']);
  });

  it('returns everything when no filter is set', () => {
    expect(ids(filterEmails(emails, {}))).toEqual(['a', 'b', 'c']);
  });
});

describe('sortEmails', () => {
  const emails = [
    email({ id: 'old', subject: 'item 10', date: new Date(2025, 0, 1), from: { email: 'z@x.io', name: 'émile' } }),
    email({ id: 'new', subject: 'Item 9', date: new Date(2026, 0, 1), from: { email: 'a@x.io', name: 'Zoe' } }),
  ];

  it('orders by date both ways without mutating the input', () => {
    expect(ids(sortEmails(emails, 'newest'))).toEqual(['new', 'old']);
    expect(ids(sortEmails(emails, 'oldest'))).toEqual(['old', 'new']);
    expect(ids(emails)).toEqual(['old', 'new']);
  });

  it('sorts names and subjects with the locale collator', () => {
    expect(ids(sortEmails(emails, 'sender-asc'))).toEqual(['old', 'new']);
    expect(ids(sortEmails(emails, 'subject-asc'))).toEqual(['new', 'old']);
  });
});
