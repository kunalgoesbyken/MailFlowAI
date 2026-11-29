import { describe, expect, it, vi } from 'vitest';
import { createApiMethods } from './api';
import { GmailApiError, isNotFound } from './errors';

type Sent = { raw: string; threadId?: string };

const decode = (raw: string): string => Buffer.from(raw, 'base64url').toString('utf8');

const stubSend = () => {
  const bodies: string[] = [];
  const fetchMock = vi.fn(async (request: Request) => {
    bodies.push(await request.clone().text());
    if (request.url.endsWith('/messages/send')) return Response.json({ id: 'sent-1', threadId: 't1' });
    return Response.json({ id: 'x' });
  });
  vi.stubGlobal('fetch', fetchMock);
  return Object.assign(fetchMock, { bodies });
};

const sendAndRead = async (options: Partial<Parameters<ReturnType<typeof createApiMethods>['sendEmail']>[0]>) => {
  const fetchMock = stubSend();
  const api = createApiMethods('token');
  await api.sendEmail({ to: ['a@example.com'], subject: 'Hi', body: 'Hello', ...options });
  const request = fetchMock.mock.calls[0][0];
  const payload = JSON.parse(fetchMock.bodies[0]) as Sent;
  const message = decode(payload.raw);
  const [head, ...rest] = message.split('\r\n\r\n');
  return { request, payload, message, headers: head.split('\r\n'), body: rest.join('\r\n\r\n') };
};

describe('sendEmail header safety', () => {
  it('strips CR and LF from recipients so a header cannot be injected', async () => {
    const { headers } = await sendAndRead({
      to: ['victim@example.com\r\nBcc: attacker@evil.test'],
      cc: ['cc@example.com\nX-Evil: 1'],
      bcc: ['bcc@example.com\rSubject: spoof'],
    });
    expect(headers).toContain('To: victim@example.comBcc: attacker@evil.test');
    expect(headers.filter((line) => /^Bcc:/i.test(line))).toHaveLength(1);
    expect(headers.some((line) => line.startsWith('X-Evil'))).toBe(false);
    expect(headers.filter((line) => /^Subject:/i.test(line))).toHaveLength(1);
  });

  it('removes every control character and DEL from addresses', async () => {
    const { headers } = await sendAndRead({ to: ['a\u0000b\u0007c\u007f@example.com', 'd@example.com'] });
    expect(headers).toContain('To: abc@example.com, d@example.com');
  });

  it('encodes the subject so CRLF and non ASCII text survive without breaking headers', async () => {
    const subject = 'Hello 😀 héllo\r\nBcc: attacker@evil.test';
    const { headers } = await sendAndRead({ subject });
    const line = headers.find((header) => header.startsWith('Subject: '));
    const match = /^Subject: =\?utf-8\?B\?(.+)\?=$/.exec(line ?? '');
    expect(match).not.toBeNull();
    expect(Buffer.from(match![1], 'base64').toString('utf8')).toBe(subject);
    expect(headers.some((header) => header.startsWith('Bcc:'))).toBe(false);
  });

  it('keeps the body after the blank line and does not interpret it as headers', async () => {
    const { headers, body } = await sendAndRead({ body: 'Line1\r\nBcc: not-a-header\r\n\r\nLine3' });
    expect(headers.some((header) => header.startsWith('Bcc:'))).toBe(false);
    expect(body).toBe('Line1\r\nBcc: not-a-header\r\n\r\nLine3');
  });

  it('posts url safe base64 without padding and forwards the thread id', async () => {
    const { payload, request } = await sendAndRead({ threadId: 'thread-9', body: '???>>>~~~ 😀'.repeat(50) });
    expect(payload.raw).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(payload.threadId).toBe('thread-9');
    expect(request.method).toBe('POST');
    expect(request.headers.get('authorization')).toBe('Bearer token');
  });

  it('handles a very large body without overflowing the call stack and round trips it', async () => {
    const big = 'é😀x'.repeat(120_000);
    const { body } = await sendAndRead({ body: big });
    expect(body).toBe(big);
  });
});

describe('sendEmail reply threading', () => {
  it('sets In-Reply-To and builds References from valid message ids only', async () => {
    const { headers } = await sendAndRead({
      inReplyTo: '<c@mail.example>',
      references: '<a@mail.example> garbage <b@mail.example> <bad<id@x> <> <c@mail.example>',
    });
    expect(headers).toContain('In-Reply-To: <c@mail.example>');
    expect(headers).toContain('References: <a@mail.example> <b@mail.example> <c@mail.example> <c@mail.example>');
  });

  it('ignores a malformed In-Reply-To completely', async () => {
    for (const inReplyTo of ['no-brackets@x', '<>', '<a><b>', '<a@x', '', undefined]) {
      const { headers } = await sendAndRead({ inReplyTo, references: '<a@x>' });
      expect(headers.some((line) => /^(In-Reply-To|References):/.test(line))).toBe(false);
    }
  });

  it('cannot smuggle a header through the references or in-reply-to values', async () => {
    const { headers } = await sendAndRead({
      inReplyTo: '<ok@x>\r\nBcc: evil@x.test',
      references: '<a@x>\r\nBcc: evil@x.test',
    });
    expect(headers.some((line) => line.startsWith('Bcc:'))).toBe(false);
    expect(headers).toContain('References: <a@x> <ok@x>');
  });
});

describe('sendEmail failures', () => {
  it('surfaces the Gmail error text and status', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('quota exceeded', { status: 429 })));
    const api = createApiMethods('token');
    const error = await api.sendEmail({ to: ['a@x.io'], subject: 's', body: 'b' }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(GmailApiError);
    expect(error).toMatchObject({ status: 429 });
    expect((error as Error).message).toContain('quota exceeded');
  });
});

describe('error statuses', () => {
  it('reports a missing message as not found', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Requested entity was not found.', { status: 404 })));
    const api = createApiMethods('token');
    const error = await api.modifyMessage('gone', ['INBOX'], []).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(GmailApiError);
    expect(isNotFound(error)).toBe(true);
  });

  it('keeps network failures apart from Gmail answers', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    const api = createApiMethods('token');
    const error = await api.modifyMessage('m1', ['INBOX'], []).catch((caught: unknown) => caught);
    expect(error).not.toBeInstanceOf(GmailApiError);
    expect(isNotFound(error)).toBe(false);
  });

  it('does not treat other failures as not found', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('backend error', { status: 500 })));
    const error = await createApiMethods('token').getMessage('m1').catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 500 });
    expect(isNotFound(error)).toBe(false);
  });
});

describe('listEmails', () => {
  it('sends every label as its own parameter and returns the parsed page with its cursor', async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        urls.push(request.url);
        if (request.url.includes('/messages?')) {
          return Response.json({ messages: [{ id: 'm1', threadId: 't1' }], nextPageToken: 'next-2', resultSizeEstimate: 1 });
        }
        return Response.json({ id: 'm1', threadId: 't1', labelIds: ['INBOX'] });
      })
    );
    const page = await createApiMethods('token').listEmails(['INBOX', 'UNREAD'], 30, 'page-2');
    const list = new URL(urls[0]);
    expect(list.searchParams.getAll('labelIds')).toEqual(['INBOX', 'UNREAD']);
    expect(list.searchParams.get('pageToken')).toBe('page-2');
    expect(page.nextPageToken).toBe('next-2');
    expect(page.emails.map((email) => email.id)).toEqual(['m1']);
  });

  it('returns a null cursor on the last page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ resultSizeEstimate: 0 })));
    expect(await createApiMethods('token').listEmails(['SENT'], 30)).toEqual({ emails: [], nextPageToken: null });
  });
});

describe('searchEmails', () => {
  it('sends the query with the page token and returns the parsed page with its cursor', async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        urls.push(request.url);
        if (request.url.includes('/messages?')) {
          return Response.json({ messages: [{ id: 'm2', threadId: 't2' }], nextPageToken: 'next-3', resultSizeEstimate: 1 });
        }
        return Response.json({ id: 'm2', threadId: 't2', labelIds: ['INBOX'] });
      })
    );
    const page = await createApiMethods('token').searchEmails('from:acme.com', 50, 'page-2');
    const search = new URL(urls[0]);
    expect(search.searchParams.get('q')).toBe('from:acme.com');
    expect(search.searchParams.get('pageToken')).toBe('page-2');
    expect(page).toMatchObject({ nextPageToken: 'next-3', emails: [{ id: 'm2' }] });
  });
});

describe('deleteDraft', () => {
  const stubStatus = (status: number) => vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status })));

  it.each([204, 404])('treats status %i as deleted', async (status) => {
    stubStatus(status);
    await expect(createApiMethods('token').deleteDraft('d1')).resolves.toBeUndefined();
  });

  it('throws a typed error when Gmail fails', async () => {
    stubStatus(500);
    await expect(createApiMethods('token').deleteDraft('d1')).rejects.toBeInstanceOf(GmailApiError);
  });
});

describe('getBatchMessages', () => {
  it('never runs more than the concurrency limit at once and keeps successes when some fail', async () => {
    let active = 0;
    let peak = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 5));
        active -= 1;
        const id = request.url.split('/').pop() as string;
        if (id === 'm3') return new Response('boom', { status: 500 });
        return Response.json({ id, threadId: `t-${id}` });
      })
    );
    const api = createApiMethods('token');
    const ids = Array.from({ length: 30 }, (_, index) => `m${index}`);
    const messages = await api.getBatchMessages(ids);
    expect(peak).toBeLessThanOrEqual(8);
    expect(peak).toBeGreaterThan(1);
    expect(messages).toHaveLength(29);
    expect(messages.map((message) => message.id)).not.toContain('m3');
  });

  it('returns an empty list for no ids', async () => {
    stubSend();
    expect(await createApiMethods('token').getBatchMessages([])).toEqual([]);
  });
});
