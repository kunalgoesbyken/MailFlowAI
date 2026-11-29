import { describe, expect, it } from 'vitest';
import { HttpError } from '@/lib/chat-guard';
import { TRIAGE_LIMITS, categoryFromLabelName, isTriageCategory, labelNameFor } from './categories';
import { parseEmails } from './server';

const status = (fn: () => unknown): number => {
  try {
    fn();
  } catch (error) {
    if (error instanceof HttpError) return error.status;
    throw error;
  }
  return 200;
};

describe('parseEmails', () => {
  it('rejects non arrays, empty arrays and oversized batches', () => {
    expect(status(() => parseEmails(undefined, 5))).toBe(400);
    expect(status(() => parseEmails([], 5))).toBe(400);
    expect(status(() => parseEmails({}, 5))).toBe(400);
    expect(status(() => parseEmails(Array.from({ length: 6 }, (_, i) => ({ id: `${i}` })), 5))).toBe(413);
  });

  it('rejects entries that are not records or have no usable id', () => {
    expect(status(() => parseEmails(['x'], 5))).toBe(400);
    expect(status(() => parseEmails([{ id: '' }], 5))).toBe(400);
    expect(status(() => parseEmails([{ id: ' \u0000\u0007 ' }], 5))).toBe(400);
    expect(status(() => parseEmails([{ id: 7 }], 5))).toBe(400);
  });

  it('drops duplicate ids and cleans and caps every field', () => {
    const emails = parseEmails(
      [
        { id: 'a', from: 'x'.repeat(500), subject: 'hello\u0000\n world', snippet: 'y'.repeat(1000), category: 'promo', isNew: true },
        { id: 'a', subject: 'duplicate' },
        { id: 'b', category: 'not-a-category', isNew: 'yes' },
      ],
      5
    );
    expect(emails).toHaveLength(2);
    expect(emails[0].from).toHaveLength(TRIAGE_LIMITS.maxFromChars);
    expect(emails[0].subject).toBe('hello world');
    expect(emails[0].snippet).toHaveLength(TRIAGE_LIMITS.maxSnippetChars);
    expect(emails[0]).toMatchObject({ category: 'promo', isNew: true });
    expect(emails[1]).toMatchObject({ id: 'b', from: '', category: null, isNew: false });
  });
});

describe('categories', () => {
  it('maps labels both ways and rejects unknown names', () => {
    expect(labelNameFor('needs-reply')).toBe('MailFlow/Needs reply');
    expect(categoryFromLabelName('MailFlow/Receipt')).toBe('receipt');
    expect(categoryFromLabelName('Receipt')).toBeNull();
    expect(categoryFromLabelName('mailflow/receipt')).toBeNull();
  });

  it('validates category ids', () => {
    expect(isTriageCategory('promo')).toBe(true);
    expect(isTriageCategory('toString')).toBe(false);
    expect(isTriageCategory(undefined)).toBe(false);
  });
});
