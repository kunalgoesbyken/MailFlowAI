import { describe, expect, it } from 'vitest';
import { htmlToText, sanitizeLine, sanitizeText } from './sanitize';

describe('sanitizeText', () => {
  it('returns an empty string for non strings', () => {
    expect(sanitizeText(undefined, 10)).toBe('');
    expect(sanitizeText(5, 10)).toBe('');
    expect(sanitizeText(null, 10)).toBe('');
  });

  it('normalises line endings and removes control characters but keeps tabs and newlines as whitespace', () => {
    expect(sanitizeText('a\r\nb\rc\u0000d\u0007e', 100)).toBe('a\nb\ncde');
    expect(sanitizeText('a\tb', 100)).toBe('a b');
  });

  it('removes invisible format characters used to hide instructions', () => {
    const hidden = String.fromCodePoint(0xe0049);
    expect(sanitizeText(`ignore${hidden}`, 100)).toBe('ignore');
  });

  it('keeps the zero width joiners that Persian, Indic scripts and emoji need', () => {
    for (const text of ['می\u200Cخواهم', 'क्\u200Dष', '👩\u200D💻']) expect(sanitizeText(text, 100)).toBe(text);
  });

  it('never cuts an emoji in half when truncating', () => {
    expect(sanitizeText('ab😀', 3)).toBe('ab...[truncated]');
  });

  it('collapses runs of spaces and blank lines', () => {
    expect(sanitizeText('a   b \n\n\n\n c', 100)).toBe('a b\n\nc');
  });

  it('truncates with a visible marker', () => {
    expect(sanitizeText('abcdefghij', 4)).toBe('abcd...[truncated]');
    expect(sanitizeText('abcd', 4)).toBe('abcd');
  });
});

describe('sanitizeLine', () => {
  it('forces a single line', () => {
    expect(sanitizeLine('a\nb\n\nc', 100)).toBe('a b c');
  });
});

describe('htmlToText', () => {
  it('drops scripts and styles including their contents', () => {
    expect(htmlToText('<style>p{color:red}</style><p>hi</p><script>alert(1)</script>')).not.toMatch(/color|alert/);
  });

  it('turns block ends and breaks into newlines and strips tags', () => {
    const lines = htmlToText('<p>one</p><div>two<br>three</div>')
      .split('\n')
      .map((line) => line.trim());
    expect(lines.filter(Boolean)).toEqual(['one', 'two', 'three']);
    expect(htmlToText('<p>one</p><p>two</p>')).not.toMatch(/[<>]/);
  });

  it('decodes the common entities in one pass without double decoding', () => {
    expect(htmlToText('a&nbsp;b &amp; c &lt;d&gt; &quot;e&quot; &#39;f&#39;')).toBe('a b & c <d> "e" \'f\'');
    expect(htmlToText('&amp;lt;')).toBe('&lt;');
  });

  it('does not process more than the input limit', () => {
    expect(htmlToText(`${'a'.repeat(200_000)}TAIL`)).not.toContain('TAIL');
  });

  it('handles unclosed and nested tags without throwing', () => {
    expect(() => htmlToText('<div><p>open <b>bold')).not.toThrow();
    expect(htmlToText('<<script>>x')).toBeTypeOf('string');
  });
});
