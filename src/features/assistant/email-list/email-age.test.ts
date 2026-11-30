import { describe, expect, it } from 'vitest';
import { DAY_MS, HOUR_MS } from '@/lib/time';
import { formatDate, formatFromNow } from '@/lib/format';
import { formatEmailAge } from './email-age';

const NOW = new Date('2026-11-30T12:00:00Z').getTime();

describe('formatEmailAge', () => {
  it('uses relative wording for the last week', () => {
    expect(formatEmailAge(new Date(NOW - 2 * HOUR_MS).toISOString(), NOW)).toBe(formatFromNow(NOW - 2 * HOUR_MS, NOW));
    expect(formatEmailAge(new Date(NOW - DAY_MS).toISOString(), NOW)).toBe(formatFromNow(NOW - DAY_MS, NOW));
  });

  it('switches to the list date after a week', () => {
    const old = NOW - 8 * DAY_MS;
    expect(formatEmailAge(new Date(old).toISOString(), NOW)).toBe(formatDate(old, new Date(NOW)));
  });

  it('is empty for a missing or invalid date', () => {
    expect(formatEmailAge('', NOW)).toBe('');
    expect(formatEmailAge('garbage', NOW)).toBe('');
  });
});
