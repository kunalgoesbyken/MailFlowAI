import { describe, expect, it } from 'vitest';
import { cleanedBody, stripQuotedAndSignature } from './clean-body';

describe('stripQuotedAndSignature', () => {
  it('keeps a message without quotes or signature intact', () => {
    expect(stripQuotedAndSignature('Hello\n\nSee you Friday.')).toBe('Hello\n\nSee you Friday.');
  });

  it('removes quoted history together with its attribution line', () => {
    const text = 'Sounds good.\n\nOn Mon, Nov 2, Ann wrote:\n> Are you free?\n> Let me know';
    expect(stripQuotedAndSignature(text)).toBe('Sounds good.');
  });

  it('removes everything after the signature delimiter', () => {
    expect(stripQuotedAndSignature('Thanks!\n-- \nAnn Lee\nCEO')).toBe('Thanks!');
  });

  it('handles both a signature and quotes', () => {
    expect(stripQuotedAndSignature('Yes.\n-- \nSig\n> old')).toBe('Yes.');
  });

  it('returns an empty string when the whole message is a quote', () => {
    expect(stripQuotedAndSignature('> only a quote\n> more')).toBe('');
  });

  it('does not treat a line that merely contains a dash pair as a signature', () => {
    expect(stripQuotedAndSignature('a -- b\nstill here')).toBe('a -- b\nstill here');
  });

  it('keeps text that follows an inline reply attribution when no quote marker exists', () => {
    expect(stripQuotedAndSignature('He wrote:\nnot quoted')).toBe('He wrote:\nnot quoted');
  });
});

describe('cleanedBody', () => {
  it('strips hidden characters from plain bodies and caps the length', () => {
    const body = `hi\u0000 there${String.fromCodePoint(0xe0041)}\n\n\n\nbye`;
    expect(cleanedBody({ body, bodyIsHtml: false }, 100)).toBe('hi there\n\nbye');
    expect(cleanedBody({ body: 'x'.repeat(50), bodyIsHtml: false }, 10)).toHaveLength(10);
  });

  it('handles an empty body', () => {
    expect(cleanedBody({ body: '', bodyIsHtml: false }, 10)).toBe('');
  });
});
