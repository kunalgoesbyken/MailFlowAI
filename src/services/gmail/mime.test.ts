import { describe, expect, it } from 'vitest';
import { DEFAULT_MIME_TYPE, buildMultipartMessage, cleanFilename, sanitizeMimeType, type MimeAttachment } from './mime';

const CRLF = '\r\n';
const BASE64_LINE = 76;
const FOLDED_LINE = 78;

const attachment = (filename: string, content = 'hello', mimeType = 'text/plain'): MimeAttachment => ({
  filename,
  mimeType,
  data: new Blob([content]),
});

const build = async (attachments: MimeAttachment[]): Promise<string> =>
  (await buildMultipartMessage(['To: a@example.com', 'Subject: Hi'], 'Body', attachments)).text();

const firstAttachmentHeaders = (message: string): string => {
  const boundary = message.match(/boundary="([^"]+)"/)?.[1] ?? '';
  const part = message.split(`--${boundary}${CRLF}`)[2];
  return part.slice(0, part.indexOf(CRLF + CRLF));
};

const unfold = (headers: string): string => headers.split(`${CRLF} `).join('');

const extendedFilename = (headers: string): string => {
  const disposition = unfold(headers)
    .split(CRLF)
    .find((line) => line.startsWith('Content-Disposition:')) ?? '';
  const params = disposition
    .split(';')
    .map((param) => param.trim())
    .filter((param) => param.startsWith('filename*'));
  const encoded = params.map((param) => param.slice(param.indexOf('=') + 1)).join('');
  return decodeURIComponent(encoded.replace("UTF-8''", ''));
};

describe('cleanFilename', () => {
  it('drops control and bidi characters and path separators', () => {
    expect(cleanFilename('a\r\nb‮c/d\\e.pdf')).toBe('abc_d_e.pdf');
  });

  it('falls back to a default name when nothing is left', () => {
    expect(cleanFilename(' \u0000 ')).toBe('attachment');
  });

  it('keeps accents, CJK and emoji whole', () => {
    expect(cleanFilename('Überweisung 東京 📎.pdf')).toBe('Überweisung 東京 📎.pdf');
  });
});

describe('sanitizeMimeType', () => {
  it('lowercases a valid type', () => {
    expect(sanitizeMimeType(' Image/PNG ')).toBe('image/png');
  });

  it('rejects parameters and header breaks', () => {
    expect(sanitizeMimeType('text/html; charset=x')).toBe(DEFAULT_MIME_TYPE);
    expect(sanitizeMimeType('text/plain\r\nBcc: x@example.com')).toBe(DEFAULT_MIME_TYPE);
  });
});

describe('buildMultipartMessage', () => {
  it('encodes non ascii filenames with RFC 2231 and an ascii fallback', async () => {
    const headers = firstAttachmentHeaders(await build([attachment('März 東京.pdf')]));
    expect(headers).toContain('filename="M_rz __.pdf"');
    expect(extendedFilename(headers)).toBe('März 東京.pdf');
  });

  it('splits long filenames into continuations that decode back to the name', async () => {
    const name = `${'Отчёт за квартал '.repeat(6)}.xlsx`;
    const headers = firstAttachmentHeaders(await build([attachment(name)]));
    expect(headers).toContain('filename*0*=UTF-8');
    expect(headers).toContain('filename*1*=');
    expect(extendedFilename(headers)).toBe(name);
    const continuations = headers.split(CRLF).filter((line) => line.trimStart().startsWith('filename*'));
    for (const line of continuations) expect(line.length).toBeLessThanOrEqual(FOLDED_LINE);
  });

  it('cannot be used to inject headers through the filename', async () => {
    const message = await build([attachment('x.txt"\r\nBcc: victim@example.com\r\n')]);
    expect(message.split(CRLF).some((line) => line.toLowerCase().startsWith('bcc:'))).toBe(false);
    expect(firstAttachmentHeaders(message)).toContain('filename="x.txt_Bcc: victim@example.com"');
  });

  it('base64 encodes the content in short lines', async () => {
    const content = 'x'.repeat(500);
    const message = await build([attachment('a.txt', content)]);
    const body = message.split(CRLF + CRLF)[3].split('\r\n--')[0];
    const lines = body.split(CRLF).filter(Boolean);
    expect(lines.every((line) => line.length <= BASE64_LINE)).toBe(true);
    expect(atob(lines.join(''))).toBe(content);
  });
});
