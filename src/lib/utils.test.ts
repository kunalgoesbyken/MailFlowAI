import { describe, expect, it } from 'vitest';
import { base64UrlDecode, getAvatarColor, getInitials, truncate } from './utils';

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

describe('small formatters', () => {
  it('truncates only when needed', () => {
    expect(truncate('abc', 3)).toBe('abc');
    expect(truncate('abcd', 3)).toBe('abc...');
  });

  it('builds initials from one or many words', () => {
    expect(getInitials('ann')).toBe('AN');
    expect(getInitials('Ann Marie Lee')).toBe('AL');
    expect(getInitials('  Ann   Lee ')).toBe('AL');
  });

  it('gives the same avatar color for the same email', () => {
    expect(getAvatarColor('a@x.io')).toBe(getAvatarColor('a@x.io'));
    expect(getAvatarColor('')).toMatch(/^bg-/);
  });
});
