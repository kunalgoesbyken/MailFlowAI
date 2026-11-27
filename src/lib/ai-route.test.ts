import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GROQ_KEY_HEADER, GROQ_KEY_MAX_LENGTH, GROQ_KEY_PREFIX, isGroqKeyShape } from './groq-key';

const createGroq = vi.hoisted(() => vi.fn(({ apiKey }: { apiKey: string }) => (modelId: string) => ({ apiKey, modelId })));

vi.mock('@ai-sdk/groq', () => ({ createGroq }));

import { AI_MODEL, aiRoute } from './ai-route';

const CLIENT_ID = 'client-id.apps.googleusercontent.com';
const VALID_KEY = `${GROQ_KEY_PREFIX}abcdef123456`;

let nextIp = 0;

const stubGoogle = () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).includes('tokeninfo')) return Response.json({ aud: CLIENT_ID, expires_in: '3000' });
      const bearer = (init?.headers as Record<string, string>).Authorization;
      return Response.json({ emailAddress: `${bearer.slice('Bearer '.length)}@example.com` });
    })
  );
};

const call = (init: { headers?: Record<string, string>; body?: string; token?: string } = {}) => {
  nextIp += 1;
  return new Request('http://localhost/api/ai/test', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${init.token ?? 'route-token'}`,
      'x-forwarded-for': `10.0.0.${nextIp}`,
      ...init.headers,
    },
    body: init.body ?? '{"hello":"world"}',
  });
};

const handler = vi.fn(async ({ body, model, subject, accessToken }) => Response.json({ body, model, subject, accessToken }));

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_GMAIL_CLIENT_ID', CLIENT_ID);
  vi.stubEnv('GROQ_API_KEY', '');
  stubGoogle();
});

describe('isGroqKeyShape', () => {
  it('requires the gsk_ prefix and a sane length', () => {
    expect(isGroqKeyShape(VALID_KEY)).toBe(true);
    expect(isGroqKeyShape('sk-abc')).toBe(false);
    expect(isGroqKeyShape('')).toBe(false);
    expect(isGroqKeyShape(GROQ_KEY_PREFIX + 'x'.repeat(GROQ_KEY_MAX_LENGTH))).toBe(false);
    expect(isGroqKeyShape(GROQ_KEY_PREFIX + 'x'.repeat(GROQ_KEY_MAX_LENGTH - GROQ_KEY_PREFIX.length))).toBe(true);
  });
});

describe('aiRoute', () => {
  it('rejects unauthenticated requests before touching the body or the AI provider', async () => {
    const response = await aiRoute(handler)(new Request('http://localhost', { method: 'POST', body: '{}' }));
    expect(response.status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
    expect(createGroq).not.toHaveBeenCalled();
  });

  it('uses the visitor key from the header, and prefers it over the server key', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const response = await aiRoute(handler)(call({ headers: { [GROQ_KEY_HEADER]: VALID_KEY } }));
    expect(response.status).toBe(200);
    expect(createGroq).toHaveBeenCalledWith({ apiKey: VALID_KEY });
    const payload = await response.json();
    expect(payload.model).toEqual({ apiKey: VALID_KEY, modelId: AI_MODEL });
    expect(payload.subject).toBe('user:route-token@example.com');
    expect(payload.accessToken).toBe('route-token');
  });

  it('falls back to the server key when the header is absent', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const response = await aiRoute(handler)(call());
    expect(response.status).toBe(200);
    expect(createGroq).toHaveBeenCalledWith({ apiKey: 'gsk_server' });
  });

  it('rejects a visitor key with the wrong shape instead of silently using the server key', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const response = await aiRoute(handler)(call({ headers: { [GROQ_KEY_HEADER]: 'not-a-groq-key' } }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Invalid Groq key' });
    expect(handler).not.toHaveBeenCalled();
  });

  it('answers 500 when neither a visitor key nor a server key exists', async () => {
    const response = await aiRoute(handler)(call());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'AI is not configured' });
  });

  it('rejects bodies that are not JSON objects', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    for (const body of ['[]', '"text"', 'null', '42']) {
      expect((await aiRoute(handler)(call({ body }))).status).toBe(400);
    }
    expect(handler).not.toHaveBeenCalled();
  });

  it('turns handler crashes into a generic 500 that leaks nothing', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const crashing = aiRoute(async () => {
      throw new Error('secret detail gsk_leak');
    });
    const response = await crashing(call());
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('gsk_leak');
    expect(JSON.stringify(logged.mock.calls)).not.toContain('gsk_leak');
  });

  it('rate limits one IP after the per IP budget', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const route = aiRoute(handler);
    const sameIp = (user: number) =>
      new Request('http://localhost', {
        method: 'POST',
        body: '{}',
        headers: { authorization: `Bearer ip-limit-${user}`, 'x-forwarded-for': '203.0.113.99' },
      });
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++) statuses.push((await route(sameIp(i))).status);
    expect(statuses.slice(0, 60).every((status) => status === 200)).toBe(true);
    expect(statuses[60]).toBe(429);
  });
});
