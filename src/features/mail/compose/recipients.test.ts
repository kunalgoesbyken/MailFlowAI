import { describe, expect, it } from 'vitest';
import { isValidRecipientList, normalizeRecipients, splitRecipients } from './recipients';

describe('recipients', () => {
  it('accepts several addresses separated by commas or semicolons', () => {
    expect(isValidRecipientList('ann@x.io, bob@y.io')).toBe(true);
    expect(isValidRecipientList('ann@x.io; bob@y.io')).toBe(true);
    expect(normalizeRecipients(' ann@x.io ;bob@y.io, ')).toBe('ann@x.io, bob@y.io');
  });

  it('accepts display names around the address', () => {
    expect(isValidRecipientList('Ann Lee <ann@x.io>, "Bob" <bob@y.io>')).toBe(true);
  });

  it('rejects a list with any invalid address', () => {
    expect(isValidRecipientList('ann@x.io, not an address')).toBe(false);
  });

  it('treats an empty field as no recipients', () => {
    expect(splitRecipients(' , ')).toEqual([]);
    expect(isValidRecipientList('')).toBe(true);
  });
});
