import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHAT_LIMITS,
  HttpError,
  authenticateGoogle,
  buildChatContext,
  clean,
  createRateLimiter,
  getClientIp,
  readJsonBody,
  toErrorResponse,
  validateMessages,
} from './chat-guard';

const CLIENT_ID = 'client-id.apps.googleusercontent.com';

const thrown = (fn: () => unknown): HttpError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof HttpError) return error;
    throw error;
  }
  throw new Error('expected HttpError');
};

const rejected = async (promise: Promise<unknown>): Promise<HttpError> => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpError) return error;
    throw error;
  }
  throw new Error('expected HttpError');
};

const jsonRequest = (body: string, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api', { method: 'POST', body, headers });

describe('createRateLimiter', () => {
  it('allows up to the limit and then answers 429 with Retry-After', () => {
    const check = createRateLimiter({ limit: 2, windowMs: 60_000 });
    check('a', 0);
    check('a', 1000);
    const error = thrown(() => check('a', 2000));
    expect(error.status).toBe(429);
    expect(error.headers).toEqual({ 'Retry-After': '58' });
  });

  it('slides the window instead of resetting it', () => {
    const check = createRateLimiter({ limit: 2, windowMs: 60_000 });
    check('a', 0);
    check('a', 30_000);
    expect(() => check('a', 59_999)).toThrow(HttpError);
    expect(() => check('a', 60_000)).not.toThrow();
    expect(() => check('a', 60_001)).toThrow(HttpError);
  });

  it('counts keys independently', () => {
    const check = createRateLimiter({ limit: 1, windowMs: 1000 });
    check('a', 0);
    expect(() => check('b', 0)).not.toThrow();
    expect(() => check('a', 1)).toThrow(HttpError);
  });

  it('does not count rejected requests against the caller', () => {
    const check = createRateLimiter({ limit: 1, windowMs: 1000 });
    check('a', 0);
    for (let i = 1; i < 50; i++) expect(() => check('a', i)).toThrow(HttpError);
    expect(() => check('a', 1000)).not.toThrow();
  });

  it('never reports a Retry-After below one second', () => {
    const check = createRateLimiter({ limit: 1, windowMs: 1000 });
    check('a', 0);
    expect(thrown(() => check('a', 999)).headers).toEqual({ 'Retry-After': '1' });
  });
});

describe('getClientIp', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('ignores client-supplied forwarding headers without a trusted proxy', () => {
    const req = new Request('http://localhost', { headers: { 'x-forwarded-for': '1.2.3.4', 'x-real-ip': '9.9.9.9' } });
    expect(getClientIp(req)).toBeNull();
  });

  it('takes the entry the trusted proxy appended, counted from the right', () => {
    vi.stubEnv('TRUSTED_PROXY_HOPS', '1');
    const spoofed = new Request('http://localhost', { headers: { 'x-forwarded-for': '6.6.6.6, 1.2.3.4' } });
    expect(getClientIp(spoofed)).toBe('1.2.3.4');
    vi.stubEnv('TRUSTED_PROXY_HOPS', '2');
    expect(getClientIp(spoofed)).toBe('6.6.6.6');
    vi.stubEnv('TRUSTED_PROXY_HOPS', '3');
    expect(getClientIp(spoofed)).toBeNull();
  });

  it('uses the platform header on Vercel', () => {
    vi.stubEnv('VERCEL', '1');
    expect(getClientIp(new Request('http://localhost', { headers: { 'x-vercel-forwarded-for': '7.7.7.7' } }))).toBe('7.7.7.7');
    expect(getClientIp(new Request('http://localhost', { headers: { 'x-real-ip': '9.9.9.9' } }))).toBe('9.9.9.9');
    expect(getClientIp(new Request('http://localhost'))).toBeNull();
  });
});

describe('toErrorResponse', () => {
  it('serialises status, message and headers', async () => {
    const response = toErrorResponse(new HttpError(429, 'Too many requests', { 'Retry-After': '5' }));
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('5');
    expect(await response.json()).toEqual({ error: 'Too many requests' });
  });
});

describe('readJsonBody', () => {
  it('parses a JSON body', async () => {
    expect(await readJsonBody(jsonRequest('{"a":1}'), 100)).toEqual({ a: 1 });
  });

  it('rejects early when content-length already exceeds the limit', async () => {
    const req = jsonRequest('{}', { 'content-length': '101' });
    expect((await rejected(readJsonBody(req, 100))).status).toBe(413);
  });

  it('enforces the limit while streaming when content-length is absent or wrong', async () => {
    const big = JSON.stringify({ text: 'x'.repeat(500) });
    const req = jsonRequest(big, { 'content-length': '10' });
    expect((await rejected(readJsonBody(req, 100))).status).toBe(413);
  });

  it('counts bytes, not characters', async () => {
    const body = JSON.stringify({ t: '€€€€' });
    expect(body.length).toBeLessThan(15);
    expect(Buffer.byteLength(body)).toBeGreaterThan(15);
    expect((await rejected(readJsonBody(jsonRequest(body), 15))).status).toBe(413);
  });

  it('accepts a body of exactly the limit', async () => {
    const body = '{"a":1}';
    expect(await readJsonBody(jsonRequest(body), Buffer.byteLength(body))).toEqual({ a: 1 });
  });

  it('answers 400 for invalid JSON and for a missing body', async () => {
    expect((await rejected(readJsonBody(jsonRequest('{nope'), 100))).status).toBe(400);
    expect((await rejected(readJsonBody(new Request('http://localhost'), 100))).status).toBe(400);
  });

  it('reassembles unicode that is split across chunks', async () => {
    const bytes = new TextEncoder().encode('{"t":"héllo 😀"}');
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      },
    });
    const req = new Request('http://localhost', { method: 'POST', body: stream, duplex: 'half' } as RequestInit);
    expect(await readJsonBody(req, 1000)).toEqual({ t: 'héllo 😀' });
  });
});

describe('validateMessages', () => {
  const user = (text: string) => ({ id: 'm', role: 'user', parts: [{ type: 'text', text }] });

  it('returns well formed messages untouched', () => {
    const messages = [user('hi')];
    expect(validateMessages(messages)).toBe(messages);
  });

  it.each([[undefined], [null], ['x'], [{}], [[]]])('rejects %j as a messages array', (value) => {
    expect(thrown(() => validateMessages(value)).status).toBe(400);
  });

  it('rejects more than the maximum number of messages with 413', () => {
    const messages = Array.from({ length: CHAT_LIMITS.maxMessages + 1 }, () => user('x'));
    expect(thrown(() => validateMessages(messages)).status).toBe(413);
  });

  it('only allows user and assistant roles', () => {
    expect(thrown(() => validateMessages([{ role: 'system', parts: [] }])).status).toBe(400);
    expect(thrown(() => validateMessages([{ role: 'tool', parts: [] }])).status).toBe(400);
    expect(thrown(() => validateMessages(['text'])).status).toBe(400);
    expect(thrown(() => validateMessages([null])).status).toBe(400);
  });

  it('requires a parts array of typed records', () => {
    expect(thrown(() => validateMessages([{ role: 'user' }])).status).toBe(400);
    expect(thrown(() => validateMessages([{ role: 'user', parts: ['x'] }])).status).toBe(400);
    expect(thrown(() => validateMessages([{ role: 'user', parts: [{ text: 'x' }] }])).status).toBe(400);
  });

  it('caps parts per message and text length', () => {
    const parts = Array.from({ length: CHAT_LIMITS.maxPartsPerMessage + 1 }, () => ({ type: 'text', text: 'x' }));
    expect(thrown(() => validateMessages([{ role: 'user', parts }])).status).toBe(413);
    expect(thrown(() => validateMessages([user('x'.repeat(CHAT_LIMITS.maxTextChars + 1))])).status).toBe(413);
    expect(() => validateMessages([user('x'.repeat(CHAT_LIMITS.maxTextChars))])).not.toThrow();
  });

  it('rejects text parts without a string text', () => {
    expect(thrown(() => validateMessages([{ role: 'user', parts: [{ type: 'text', text: 5 }] }])).status).toBe(400);
  });
});

describe('clean', () => {
  it('strips control and invisible format characters and collapses whitespace', () => {
    expect(clean('  a\u0000b\u200Bc \n\t d\u202Ee ', 100)).toBe('a b c d e');
  });

  it('truncates after cleaning', () => {
    expect(clean('abcdef', 3)).toBe('abc');
  });

  it('keeps the zero width joiners that Persian, Indic scripts and emoji need', () => {
    for (const text of ['می\u200Cخواهم', 'क्\u200Dष', '👩\u200D💻']) expect(clean(text, 100)).toBe(text);
  });

  it('never cuts an emoji in half when truncating', () => {
    expect(clean('ab😀', 3)).toBe('ab');
  });

  it('returns an empty string for non strings', () => {
    expect(clean(42, 10)).toBe('');
    expect(clean(null, 10)).toBe('');
    expect(clean({ toString: () => 'x' }, 10)).toBe('');
  });
});

describe('buildChatContext', () => {
  it('returns an empty context when nothing is sent', () => {
    expect(buildChatContext(undefined)).toEqual({ data: null, emailIds: new Set() });
    expect(buildChatContext(null)).toEqual({ data: null, emailIds: new Set() });
  });

  it('rejects non objects and oversized contexts', () => {
    expect(thrown(() => buildChatContext('x')).status).toBe(400);
    expect(thrown(() => buildChatContext([])).status).toBe(400);
    expect(thrown(() => buildChatContext({ userEmail: 'x'.repeat(CHAT_LIMITS.maxContextBytes) })).status).toBe(413);
  });

  it('only exposes ids that really came from the client list, capped and de-noised', () => {
    const recentEmails = [
      { id: 'one', subject: 's' },
      { subject: 'no id' },
      'not a record',
      { id: '  \u0000 ' },
      ...Array.from({ length: 30 }, (_, i) => ({ id: `e${i}` })),
    ];
    const { emailIds } = buildChatContext({ recentEmails, selectedEmailId: 'picked' });
    expect(emailIds.has('one')).toBe(true);
    expect(emailIds.has('picked')).toBe(true);
    expect(emailIds.size).toBeLessThanOrEqual(CHAT_LIMITS.maxRecentEmails + 1);
    expect(emailIds.has('e29')).toBe(false);
  });

  it('formats senders and normalises counts, views and filters', () => {
    const { data } = buildChatContext({
      currentView: 'hacked',
      emailCount: { inbox: -4, sent: 2.5 },
      composeOpen: 'yes',
      filters: { isUnread: 'true', query: ' hello ' },
      recentEmails: [{ id: 'a', from: { name: 'Ann', email: 'ann@x.io' } }],
    });
    expect(data?.currentView).toBeNull();
    expect(data?.emailCount).toEqual({ inbox: 0, sent: 0 });
    expect(data?.composeOpen).toBe(false);
    expect(data?.filters).toMatchObject({ isUnread: null, query: 'hello' });
    expect(data?.recentEmails[0].from).toBe('Ann <ann@x.io>');
  });

  it('keeps known views', () => {
    expect(buildChatContext({ currentView: 'inbox' }).data?.currentView).toBe('inbox');
  });
});

describe('authenticateGoogle', () => {
  const tokenInfo = (overrides: Record<string, unknown> = {}) =>
    Response.json({ aud: CLIENT_ID, expires_in: '3000', ...overrides });
  const profile = (emailAddress = 'User@Example.com') => Response.json({ emailAddress });
  const withAuth = (token: string) => new Request('http://localhost', { headers: { authorization: `Bearer ${token}` } });

  const stubFetch = (...responses: Response[]) => {
    const fetchMock = vi.fn();
    responses.forEach((response) => fetchMock.mockResolvedValueOnce(response));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  it('fails closed when the OAuth client is not configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_GMAIL_CLIENT_ID', '');
    expect((await rejected(authenticateGoogle(withAuth('t')))).status).toBe(500);
  });

  describe('with a configured client', () => {
    it('rejects missing, malformed and oversized authorization headers', async () => {
      vi.stubEnv('NEXT_PUBLIC_GMAIL_CLIENT_ID', CLIENT_ID);
      const fetchMock = stubFetch();
      const cases = [
        new Request('http://localhost'),
        new Request('http://localhost', { headers: { authorization: 'Basic abc' } }),
        new Request('http://localhost', { headers: { authorization: 'Bearer' } }),
        new Request('http://localhost', { headers: { authorization: 'Bearer a b' } }),
        withAuth('x'.repeat(3000)),
      ];
      for (const req of cases) expect((await rejected(authenticateGoogle(req))).status).toBe(401);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('rejects a token issued to another OAuth client', async () => {
      vi.stubEnv('NEXT_PUBLIC_GMAIL_CLIENT_ID', CLIENT_ID);
      stubFetch(tokenInfo({ aud: 'someone-else' }));
      expect((await rejected(authenticateGoogle(withAuth('aud-mismatch')))).status).toBe(401);
    });

    it('rejects an expired token and a token Google refuses', async () => {
      vi.stubEnv('NEXT_PUBLIC_GMAIL_CLIENT_ID', CLIENT_ID);
      stubFetch(tokenInfo({ expires_in: '0' }));
      expect((await rejected(authenticateGoogle(withAuth('expired')))).status).toBe(401);
      stubFetch(new Response('{}', { status: 400 }));
      expect((await rejected(authenticateGoogle(withAuth('refused')))).status).toBe(401);
    });

    it('answers 503 when Google is down instead of blaming the user', async () => {
      vi.stubEnv('NEXT_PUBLIC_GMAIL_CLIENT_ID', CLIENT_ID);
      stubFetch(new Response('', { status: 503 }));
      expect((await rejected(authenticateGoogle(withAuth('outage')))).status).toBe(503);
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
      expect((await rejected(authenticateGoogle(withAuth('network')))).status).toBe(503);
    });

    it('returns a lower cased subject with the verified token and caches the verification', async () => {
      vi.stubEnv('NEXT_PUBLIC_GMAIL_CLIENT_ID', CLIENT_ID);
      const fetchMock = stubFetch(tokenInfo(), profile());
      const identity = { subject: 'user:user@example.com', accessToken: 'good-token' };
      expect(await authenticateGoogle(withAuth('good-token'))).toStrictEqual(identity);
      expect(await authenticateGoogle(withAuth('good-token'))).toStrictEqual(identity);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('rejects a profile without an email address', async () => {
      vi.stubEnv('NEXT_PUBLIC_GMAIL_CLIENT_ID', CLIENT_ID);
      stubFetch(tokenInfo(), Response.json({}));
      expect((await rejected(authenticateGoogle(withAuth('no-email')))).status).toBe(401);
    });
  });
});
