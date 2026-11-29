import { describe, expect, it } from 'vitest';
import { base64UrlDecode, extractEmailAddress, extractName, formatDate, isWithinRange, truncate } from './utils';

describe('base64UrlDecode', () => {
  it('decodes url safe alphabet with and without padding', () => {
    const text = '>>>???~~~';
    const encoded = Buffer.from(text).toString('base64url');
    expect(encoded).toMatch(/[-_]/);
    expect(base64UrlDecode(encoded)).toBe(text);
    expect(base64UrlDecode(Buffer.from(text).toString('base64'))).toBe(text);
  });

  it('decodes multibyte utf-8 correctly', () => {
    const text = 'नमस्ते 😀 café';
    expect(base64UrlDecode(Buffer.from(text).toString('base64url'))).toBe(text);
  });

  it('returns the input unchanged when it is not base64', () => {
    expect(base64UrlDecode('***')).toBe('***');
  });

  it('handles the empty string', () => {
    expect(base64UrlDecode('')).toBe('');
  });
});

describe('address helpers', () => {
  it('extracts the address from angle brackets or a bare value', () => {
    expect(extractEmailAddress('Ann <ann@x.io>')).toBe('ann@x.io');
    expect(extractEmailAddress('ann@x.io')).toBe('ann@x.io');
    expect(extractEmailAddress('')).toBe('');
    expect(extractEmailAddress('   ')).toBe('');
  });

  it('extracts a display name and removes wrapping quotes', () => {
    expect(extractName('"Ann Lee" <ann@x.io>')).toBe('Ann Lee');
    expect(extractName("'Ann' <ann@x.io>")).toBe('Ann');
    expect(extractName('ann@x.io')).toBe('');
    expect(extractName('<ann@x.io>')).toBe('');
  });
});

describe('small formatters', () => {
  it('truncates only when needed', () => {
    expect(truncate('abc', 3)).toBe('abc');
    expect(truncate('abcd', 3)).toBe('abc...');
  });

  it('never cuts an emoji in half', () => {
    expect(truncate('ab😀cd', 3)).toBe('ab...');
    expect(truncate('ab😀cd', 4)).toBe('ab😀...');
  });
});

describe('formatDate', () => {
  const now = new Date(2026, 10, 27, 15, 0);

  it('shows the time for today and a relative word for yesterday', () => {
    const today = new Date(2026, 10, 27, 9, 5);
    expect(formatDate(today, now)).toBe(new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(today));
    expect(formatDate(new Date(2026, 10, 26, 23, 59), now)).toBe('Yesterday');
  });

  it('uses the weekday within a week and month and day after that', () => {
    const threeDaysAgo = new Date(2026, 10, 24, 12);
    const lastMonth = new Date(2026, 9, 2, 12);
    expect(formatDate(threeDaysAgo, now)).toBe(new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(threeDaysAgo));
    expect(formatDate(lastMonth, now)).toBe(new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(lastMonth));
  });

  it('counts calendar days, not 24 hour spans', () => {
    expect(formatDate(new Date(2026, 10, 26, 16, 0), new Date(2026, 10, 27, 0, 30))).toBe('Yesterday');
  });
});

describe('isWithinRange', () => {
  const day = new Date(2026, 0, 15, 12);

  it('is inclusive at both ends and open when a bound is missing', () => {
    expect(isWithinRange(day, day, day)).toBe(true);
    expect(isWithinRange(day, new Date(2026, 0, 16))).toBe(false);
    expect(isWithinRange(day, undefined, new Date(2026, 0, 14))).toBe(false);
    expect(isWithinRange(day)).toBe(true);
  });
});
