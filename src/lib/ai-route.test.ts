import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_LIMITS } from './chat-guard';
import { GROQ_KEY_HEADER, GROQ_KEY_MAX_LENGTH, GROQ_KEY_PREFIX, isGroqKeyShape } from './groq-key';

const doGenerate = vi.hoisted(() => vi.fn(async () => ({})));

const createGroq = vi.hoisted(() =>
  vi.fn(({ apiKey }: { apiKey: string }) => (modelId: string) => ({
    specificationVersion: 'v3',
    provider: 'groq',
    supportedUrls: {},
    apiKey,
    modelId,
    doGenerate,
    doStream: vi.fn(),
  }))
);

vi.mock('@ai-sdk/groq', () => ({ createGroq }));

import { APICallError } from 'ai';
import { AI_MODEL, aiRoute, type AiRequest } from './ai-route';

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

const handler = vi.fn(async ({ body, model, caller }: AiRequest) => Response.json({ body, model, caller }));

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_GMAIL_CLIENT_ID', CLIENT_ID);
  vi.stubEnv('GROQ_API_KEY', '');
  vi.stubEnv('TRUSTED_PROXY_HOPS', '1');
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
    expect(payload.model).toMatchObject({ apiKey: VALID_KEY, modelId: AI_MODEL });
    expect(payload.caller).toStrictEqual({ kind: 'user', subject: 'user:route-token@example.com', accessToken: 'route-token' });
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

  it('maps provider failures thrown by any handler at the boundary', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const failWith = (statusCode: number) =>
      aiRoute(async () => {
        throw new APICallError({ message: 'provider', url: 'https://api.groq.com', requestBodyValues: {}, statusCode });
      });
    const limited = await failWith(429)(call());
    expect(limited.status).toBe(429);
    expect(await limited.json()).toStrictEqual({ error: 'The AI provider is rate limited' });
    expect((await failWith(401)(call())).status).toBe(502);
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

describe('aiRoute demo mode', () => {
  const demoCall = (ip: string, headers: Record<string, string> = {}, body = '{"hello":"world"}') =>
    new Request('http://localhost/api/ai/test', {
      method: 'POST',
      headers: { 'x-mailflow-demo': '1', 'x-forwarded-for': ip, ...headers },
      body,
    });

  it('serves demo visitors without a Google token using the server key', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const response = await aiRoute(handler)(demoCall('198.51.100.1'));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.caller).toStrictEqual({ kind: 'demo', client: '198.51.100.1' });
    expect(createGroq).toHaveBeenCalledWith({ apiKey: 'gsk_server' });
  });

  it('does not let the demo header skip authentication when it is absent or not exactly 1', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const request = new Request('http://localhost', {
      method: 'POST',
      body: '{}',
      headers: { 'x-mailflow-demo': 'true', 'x-forwarded-for': '198.51.100.2' },
    });
    expect((await aiRoute(handler)(request)).status).toBe(401);
  });

  it('limits keyless demo requests per IP and recovers a different IP independently', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const route = aiRoute(handler);
    for (let i = 0; i < DEMO_LIMITS.requestsPerWindow; i++) {
      expect((await route(demoCall('198.51.100.3'))).status).toBe(200);
    }
    const limited = await route(demoCall('198.51.100.3'));
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).not.toBeNull();
    expect((await route(demoCall('198.51.100.4'))).status).toBe(200);
  });

  it('does not spend the shared demo budget when the visitor brings their own key', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const route = aiRoute(handler);
    for (let i = 0; i < DEMO_LIMITS.requestsPerWindow + 5; i++) {
      expect((await route(demoCall('198.51.100.5', { [GROQ_KEY_HEADER]: VALID_KEY }))).status).toBe(200);
    }
    expect(createGroq).toHaveBeenLastCalledWith({ apiKey: VALID_KEY });
  });

  it('turns the shared key off when MAILFLOW_DEMO_AI is off but still accepts a visitor key', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    vi.stubEnv('MAILFLOW_DEMO_AI', 'off');
    expect((await aiRoute(handler)(demoCall('198.51.100.6'))).status).toBe(403);
    expect((await aiRoute(handler)(demoCall('198.51.100.6', { [GROQ_KEY_HEADER]: VALID_KEY }))).status).toBe(200);
  });

  it('answers 403 when no server key exists and the visitor has none', async () => {
    expect((await aiRoute(handler)(demoCall('198.51.100.7'))).status).toBe(403);
  });

  it('applies the smaller demo body limit', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    const big = JSON.stringify({ text: 'x'.repeat(DEMO_LIMITS.maxBodyBytes) });
    expect((await aiRoute(handler)(demoCall('198.51.100.8', {}, big))).status).toBe(413);
  });

  it('caps output tokens on the model the handler receives', async () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_server');
    let seen: { doGenerate: (options: Record<string, unknown>) => Promise<unknown> } | undefined;
    const capture = aiRoute(async ({ model }) => {
      seen = model as unknown as typeof seen;
      return Response.json({});
    });
    await capture(demoCall('198.51.100.9'));
    await seen!.doGenerate({ prompt: [], maxOutputTokens: 100_000 });
    expect(doGenerate).toHaveBeenCalledWith(expect.objectContaining({ maxOutputTokens: DEMO_LIMITS.maxOutputTokens }));
    await seen!.doGenerate({ prompt: [] });
    expect(doGenerate).toHaveBeenLastCalledWith(expect.objectContaining({ maxOutputTokens: DEMO_LIMITS.maxOutputTokens }));
    await seen!.doGenerate({ prompt: [], maxOutputTokens: 50 });
    expect(doGenerate).toHaveBeenLastCalledWith(expect.objectContaining({ maxOutputTokens: 50 }));
  });
});
