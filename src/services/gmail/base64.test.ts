import { describe, expect, it } from 'vitest';
import { base64UrlDecode } from '@/lib/utils';
import { toBase64, toBase64Url } from './base64';

describe('toBase64', () => {
  it('matches the reference encoder for ASCII and multibyte text', () => {
    for (const text of ['', 'a', 'ab', 'abc', 'héllo', 'नमस्ते', '😀 mixed ??? >>>']) {
      expect(toBase64(text)).toBe(Buffer.from(text, 'utf8').toString('base64'));
    }
  });

  it('encodes input larger than one chunk without overflowing the stack', () => {
    const text = 'é😀'.repeat(100_000);
    expect(toBase64(text)).toBe(Buffer.from(text, 'utf8').toString('base64'));
  });
});

describe('toBase64Url', () => {
  it('uses the url safe alphabet and drops padding', () => {
    const text = '>>>???~~~';
    const encoded = toBase64Url(text);
    expect(encoded).toBe(Buffer.from(text, 'utf8').toString('base64url'));
    expect(encoded).not.toMatch(/[+/=]/);
  });

  it('round trips through the decoder the parsers use', () => {
    for (const text of ['', 'x', 'xy', 'xyz', 'héllo 😀', '\r\n\r\nbody']) {
      expect(base64UrlDecode(toBase64Url(text))).toBe(text);
    }
  });
});
