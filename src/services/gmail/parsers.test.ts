import { describe, expect, it } from 'vitest';
import type { GmailMessage, GmailMessagePayload } from '@/types/email';
import { extractBodyFromParts, parseMessage, splitAddressList } from './parsers';

const b64url = (text: string): string => Buffer.from(text, 'utf8').toString('base64url');

const header = (name: string, value: string) => ({ name, value });

const message = (overrides: Partial<GmailMessage> & { payload?: GmailMessagePayload } = {}): GmailMessage => ({
  id: 'm1',
  threadId: 't1',
  snippet: 'snip',
  labelIds: ['INBOX', 'UNREAD'],
  ...overrides,
});

describe('parseMessage headers', () => {
  it('reads headers case-insensitively and parses name and address', () => {
    const email = parseMessage(
      message({
        payload: {
          headers: [
            header('FROM', '"Ann Lee" <ann@example.com>'),
            header('to', 'Bob <bob@example.com>, carol@example.com'),
            header('CC', 'Dan <dan@example.com>'),
            header('subject', 'Hello'),
            header('Date', 'Tue, 03 Mar 2026 10:00:00 +0000'),
            header('Message-ID', '<abc@mail>'),
            header('References', '<z@mail>'),
          ],
        },
      })
    );
    expect(email.from).toEqual({ email: 'ann@example.com', name: 'Ann Lee' });
    expect(email.to).toEqual([
      { email: 'bob@example.com', name: 'Bob' },
      { email: 'carol@example.com', name: 'carol@example.com' },
    ]);
    expect(email.cc).toEqual([{ email: 'dan@example.com', name: 'Dan' }]);
    expect(email.subject).toBe('Hello');
    expect(email.date.toISOString()).toBe('2026-03-03T10:00:00.000Z');
    expect(email.messageId).toBe('<abc@mail>');
    expect(email.references).toBe('<z@mail>');
  });

  it('falls back safely when headers are missing', () => {
    const email = parseMessage(message({ payload: undefined }));
    expect(email.subject).toBe('(No subject)');
    expect(email.from).toEqual({ email: 'unknown@example.com', name: 'Unknown' });
    expect(email.to).toEqual([]);
    expect(email.cc).toBeUndefined();
    expect(email.messageId).toBeUndefined();
    expect(email.body).toBe('');
    expect(email.bodyIsHtml).toBe(false);
  });

  it('uses a bare address as its own display name', () => {
    const email = parseMessage(message({ payload: { headers: [header('From', 'solo@example.com')] } }));
    expect(email.from).toEqual({ email: 'solo@example.com', name: 'solo@example.com' });
  });

  it('keeps a comma inside a quoted display name', () => {
    const email = parseMessage(
      message({
        payload: { headers: [header('To', '"Doe, Jane" <jane@example.com>, "Müller, Jürgen" <j@example.de>, 李雷 <li@example.cn>')] },
      })
    );
    expect(email.to).toEqual([
      { email: 'jane@example.com', name: 'Doe, Jane' },
      { email: 'j@example.de', name: 'Müller, Jürgen' },
      { email: 'li@example.cn', name: '李雷' },
    ]);
  });

  it('falls back to the received time when the Date header is unusable', () => {
    const received = Date.UTC(2026, 2, 3, 10);
    const email = parseMessage(
      message({ internalDate: String(received), payload: { headers: [header('Date', 'not a date')] } })
    );
    expect(email.date.getTime()).toBe(received);
  });

  it('maps labels and the unread flag', () => {
    expect(parseMessage(message()).isUnread).toBe(true);
    const read = parseMessage(message({ labelIds: ['INBOX'] }));
    expect(read.isUnread).toBe(false);
    expect(read.labels).toEqual(['INBOX']);
    expect(parseMessage(message({ labelIds: undefined })).labels).toEqual([]);
  });
});

describe('parseMessage bodies', () => {
  it('decodes a single part body, including unicode and unpadded base64url', () => {
    const text = 'héllo wörld 😀 ???>>>';
    const email = parseMessage(message({ payload: { mimeType: 'text/plain', body: { data: b64url(text) } } }));
    expect(email.body).toBe(text);
    expect(email.bodyIsHtml).toBe(false);
  });

  it('flags html bodies', () => {
    const email = parseMessage(message({ payload: { mimeType: 'text/html', body: { data: b64url('<p>x</p>') } } }));
    expect(email.bodyIsHtml).toBe(true);
  });

  it('prefers text/plain over text/html in a multipart message', () => {
    const email = parseMessage(
      message({
        payload: {
          parts: [
            { mimeType: 'text/html', body: { data: b64url('<b>html</b>') } },
            { mimeType: 'text/plain', body: { data: b64url('plain') } },
          ],
        },
      })
    );
    expect(email.body).toBe('plain');
    expect(email.bodyIsHtml).toBe(false);
  });

  it('digs into nested multiparts', () => {
    const email = parseMessage(
      message({
        payload: {
          parts: [
            {
              mimeType: 'multipart/alternative',
              parts: [
                { mimeType: 'text/plain', body: { data: b64url('deep plain') } },
                { mimeType: 'text/html', body: { data: b64url('<p>deep</p>') } },
              ],
            },
          ],
        },
      })
    );
    expect(email.body).toBe('deep plain');
  });

  it('survives an unparseable date and invalid base64 without throwing', () => {
    const email = parseMessage(
      message({ payload: { headers: [header('Date', 'not a date')], body: { data: '%%%not base64%%%' } } })
    );
    expect(Number.isNaN(email.date.getTime())).toBe(true);
    expect(email.body).toBe('%%%not base64%%%');
  });
});

describe('splitAddressList', () => {
  it.each([
    ['a@x.io, b@x.io', ['a@x.io', 'b@x.io']],
    ['"Doe, Jane" <j@x.io>', ['"Doe, Jane" <j@x.io>']],
    ['"Say \\"hi, there\\"" <q@x.io>, c@x.io', ['"Say \\"hi, there\\"" <q@x.io>', 'c@x.io']],
    [' , ,a@x.io,', ['a@x.io']],
    ['', []],
  ])('splits %j', (input, expected) => {
    expect(splitAddressList(input)).toEqual(expected);
  });
});

describe('extractBodyFromParts', () => {
  it('prefers a plain part anywhere in the tree over an earlier html part', () => {
    const result = extractBodyFromParts([
      { mimeType: 'text/html', body: { data: b64url('<p>h</p>') } },
      { mimeType: 'multipart/mixed', parts: [{ mimeType: 'text/plain', body: { data: b64url('p') } }] },
    ]);
    expect(result).toEqual({ body: 'p', isHtml: false });
  });

  it('falls back to nested html and reports it', () => {
    const result = extractBodyFromParts([
      { mimeType: 'multipart/related', parts: [{ mimeType: 'text/html', body: { data: b64url('<i>x</i>') } }] },
    ]);
    expect(result).toEqual({ body: '<i>x</i>', isHtml: true });
  });

  it('returns an empty body when only attachments exist', () => {
    expect(extractBodyFromParts([{ mimeType: 'application/pdf', body: {} }])).toEqual({ body: '', isHtml: false });
    expect(extractBodyFromParts([])).toEqual({ body: '', isHtml: false });
  });
});
