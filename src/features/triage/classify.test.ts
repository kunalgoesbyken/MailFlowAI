import { describe, expect, it } from 'vitest';
import { CATEGORY_LABEL, SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { Email } from '@/types/email';
import { classifyByStructure, repliedThreadIds, splitByStructure } from './classify';

const NO_REPLIES: ReadonlySet<string> = new Set();

const email = (overrides: Partial<Email> = {}): Email => ({
  id: 'm1',
  threadId: 't1',
  snippet: '',
  subject: 'Subject',
  from: { email: 'someone@example.com' },
  to: [],
  date: new Date('2026-11-25T09:00:00Z'),
  body: '',
  isUnread: true,
  labels: [SYSTEM_LABEL.inbox],
  ...overrides,
});

const withLabels = (...labels: string[]): Email => email({ labels: [SYSTEM_LABEL.inbox, ...labels] });

describe('classifyByStructure', () => {
  it.each([
    ['promotions', CATEGORY_LABEL.promotions, 'promo'],
    ['social', CATEGORY_LABEL.social, 'social'],
    ['forums', CATEGORY_LABEL.forums, 'social'],
  ])('maps the Gmail %s tab to a category', (_name, label, expected) => {
    expect(classifyByStructure(withLabels(label), NO_REPLIES)).toBe(expected);
  });

  it.each([
    ['no tab', withLabels()],
    ['the personal tab', withLabels(CATEGORY_LABEL.personal)],
    ['the updates tab', withLabels(CATEGORY_LABEL.updates)],
  ])('leaves mail with %s and no list headers to the AI', (_name, message) => {
    expect(classifyByStructure(message, NO_REPLIES)).toBeNull();
  });

  it.each([
    ['List-Unsubscribe', { hasListUnsubscribe: true }],
    ['List-Id or Precedence bulk', { isBulk: true }],
  ])('treats %s mail outside the Gmail tabs as a newsletter', (_name, signal) => {
    expect(classifyByStructure(email(signal), NO_REPLIES)).toBe('newsletter');
    expect(classifyByStructure({ ...email(signal), labels: [CATEGORY_LABEL.personal] }, NO_REPLIES)).toBe('newsletter');
  });

  it('sends updates mail with list headers to the AI', () => {
    expect(classifyByStructure(email({ labels: [CATEGORY_LABEL.updates], hasListUnsubscribe: true, isBulk: true }), NO_REPLIES)).toBeNull();
  });

  it('puts a calendar part first, even inside the promotions tab', () => {
    expect(classifyByStructure(email({ labels: [CATEGORY_LABEL.promotions], hasCalendarPart: true }), NO_REPLIES)).toBe('calendar');
  });

  it('keeps a calendar part when the user replied', () => {
    expect(classifyByStructure(email({ hasCalendarPart: true }), new Set(['t1']))).toBe('calendar');
  });

  it('leaves a thread the user replied in to the AI', () => {
    const replied = new Set(['t1']);
    expect(classifyByStructure(withLabels(CATEGORY_LABEL.promotions), replied)).toBeNull();
    expect(classifyByStructure(email({ isBulk: true }), replied)).toBeNull();
  });

  it('ignores the words of the mail and only reads labels and headers', () => {
    expect(classifyByStructure(email({ subject: 'Unsubscribe now: 50% off', snippet: 'Newsletter promo' }), NO_REPLIES)).toBeNull();
  });
});

describe('splitByStructure', () => {
  it('splits ruled mail from mail that needs the AI and keeps order', () => {
    const promo = { ...withLabels(CATEGORY_LABEL.promotions), id: 'promo' };
    const person = { ...withLabels(CATEGORY_LABEL.personal), id: 'person' };
    const invite = { ...email({ hasCalendarPart: true }), id: 'invite' };
    const { ruled, needsAi } = splitByStructure([promo, person, invite], NO_REPLIES);
    expect(ruled).toStrictEqual([
      { id: 'promo', category: 'promo' },
      { id: 'invite', category: 'calendar' },
    ]);
    expect(needsAi.map(({ id }) => id)).toStrictEqual(['person']);
  });

  it('returns nothing for an empty list', () => {
    expect(splitByStructure([], NO_REPLIES)).toStrictEqual({ ruled: [], needsAi: [] });
  });
});

describe('repliedThreadIds', () => {
  it('collects the thread of every sent message', () => {
    const ids = repliedThreadIds([email({ threadId: 'a' }), email({ threadId: 'b' }), email({ threadId: 'a' })]);
    expect([...ids]).toStrictEqual(['a', 'b']);
  });
});
