import { describe, expect, it, vi } from 'vitest';
import type { Email, EmailAddress } from '@/types/email';
import { ruleMatches, type MatchContext } from './match';
import { describeCondition, type Rule, type RuleCondition } from './schema';

const context: MatchContext = { now: new Date(2026, 10, 27, 12).getTime(), categoryOf: () => null };

const email = (overrides: Partial<Email> = {}): Email => ({
  id: 'm1',
  threadId: 't1',
  snippet: '',
  subject: 'Hello',
  from: { name: 'Someone', email: 'someone@example.org' },
  to: [{ name: 'Me', email: 'me@example.org' }],
  date: new Date(2026, 10, 26),
  body: '',
  isUnread: true,
  labels: ['INBOX'],
  ...overrides,
});

const ruleWith = (condition: RuleCondition): Rule => ({
  name: 'Test',
  match: 'all',
  conditions: [condition],
  actions: [{ type: 'archive' }],
});

const fromRule = (value: string): Rule => ruleWith({ field: 'from', value });
const sentBy = (from: EmailAddress): Email => email({ from });

describe('from and to conditions', () => {
  it.each([
    ['acme.com', { name: 'acme.com', email: 'attacker@evil.io' }],
    ['acme.com', { name: 'Billing <billing@acme.com>', email: 'attacker@evil.io' }],
    ['priya@acme.com', { name: 'priya@acme.com', email: 'attacker@evil.io' }],
    ['@acme.com', { name: '@acme.com', email: 'attacker@evil.io' }],
  ])('ignores a display name spoofing %s', (value, from) => {
    expect(ruleMatches(fromRule(value), sentBy(from), context)).toBe(false);
  });

  it.each([
    ['acme.com', 'billing@acme.com'],
    ['acme.com', 'billing@mail.acme.com'],
    ['ACME.com', 'Billing@Acme.COM'],
    ['@acme.com', 'billing@acme.com'],
    ['priya@acme.com', 'Priya@ACME.com'],
  ])('matches %s against the address %s', (value, address) => {
    expect(ruleMatches(fromRule(value), sentBy({ name: 'Anyone', email: address }), context)).toBe(true);
  });

  it.each([
    ['acme.com', 'billing@evilacme.com'],
    ['acme.com', 'billing@evil-acme.com'],
    ['acme.com', 'billing@acme.com.evil.io'],
    ['priya@acme.com', 'priya@acme.com.evil.io'],
    ['priya@acme.com', 'xpriya@acme.com'],
  ])('does not match %s against the look-alike address %s', (value, address) => {
    expect(ruleMatches(fromRule(value), sentBy({ name: 'Anyone', email: address }), context)).toBe(false);
  });

  it('matches a plain name against the display name only', () => {
    expect(ruleMatches(fromRule('Priya'), sentBy({ name: 'Priya Shah', email: 'ps@acme.com' }), context)).toBe(true);
    expect(ruleMatches(fromRule('acme'), sentBy({ name: 'Billing', email: 'billing@acme.com' }), context)).toBe(false);
  });

  it('matches recipients in To and Cc by address', () => {
    const rule = ruleWith({ field: 'to', value: 'team.acme.com' });
    expect(ruleMatches(rule, email({ cc: [{ name: 'Team', email: 'all@team.acme.com' }] }), context)).toBe(true);
    expect(ruleMatches(rule, email({ to: [{ name: 'team.acme.com', email: 'me@example.org' }] }), context)).toBe(false);
  });

  it('treats prototype names as plain text', () => {
    for (const value of ['__proto__', 'constructor', 'toString']) {
      expect(ruleMatches(fromRule(value), sentBy({ name: value, email: 'x@example.org' }), context)).toBe(true);
      expect(ruleMatches(fromRule(value), sentBy({ name: 'Other', email: 'x@example.org' }), context)).toBe(false);
    }
  });
});

describe('text folding', () => {
  it.each([
    ['ÉTÉ', 'Programme été 2026'],
    ['ｉｎｖｏｉｃｅ', 'Your INVOICE is ready'],
    ['請求書', '11月の請求書'],
    ['فاتورة', 'فاتورة شهر نوفمبر'],
  ])('matches the subject word %s in %s', (value, subject) => {
    expect(ruleMatches(ruleWith({ field: 'subject', value }), email({ subject }), context)).toBe(true);
  });

  it('keeps accents significant', () => {
    expect(ruleMatches(ruleWith({ field: 'subject', value: 'resume' }), email({ subject: 'Résumé attached' }), context)).toBe(
      false
    );
  });
});

describe('older than days', () => {
  it('counts calendar days across a daylight saving change', () => {
    vi.stubEnv('TZ', 'America/New_York');
    const now = new Date(2026, 2, 8, 12).getTime();
    const rule = ruleWith({ field: 'olderThanDays', days: 1 });
    expect(ruleMatches(rule, email({ date: new Date(2026, 2, 7, 11, 30) }), { ...context, now })).toBe(true);
    expect(ruleMatches(rule, email({ date: new Date(2026, 2, 7, 12, 30) }), { ...context, now })).toBe(false);
  });

  it('ignores emails without a valid date', () => {
    const rule = ruleWith({ field: 'olderThanDays', days: 1 });
    expect(ruleMatches(rule, email({ date: new Date(Number.NaN) }), context)).toBe(false);
  });
});

describe('describeCondition', () => {
  it.each([
    [{ field: 'from', value: 'Priya@Acme.com' }, 'Sender address is "priya@acme.com"'],
    [{ field: 'from', value: '@acme.com' }, 'Sender address is at the domain "acme.com"'],
    [{ field: 'from', value: 'linkedin.com' }, 'Sender address is at the domain "linkedin.com"'],
    [{ field: 'from', value: 'Priya Shah' }, 'Sender display name contains "Priya Shah"'],
    [{ field: 'to', value: 'Dr. Rao' }, 'A recipient display name contains "Dr. Rao"'],
    [{ field: 'subject', value: 'invoice' }, 'Subject contains "invoice"'],
  ] satisfies [RuleCondition, string][])('describes %j', (condition, expected) => {
    expect(describeCondition(condition)).toBe(expected);
  });
});
