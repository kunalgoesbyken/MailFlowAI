import { generateText } from 'ai';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AI_CREDIT_HEADERS, AI_RUN_HEADER } from './ai-credit-headers';
import { HttpError } from './errors';
import { AI_ERROR } from './ai-errors';
import { GLOBAL_LIMITS, aiRoute } from './ai-route';

const hoisted = vi.hoisted(() => ({ calls: [] as { maxOutputTokens?: number }[] }));

vi.mock('@ai-sdk/groq', async () => {
  const { MockLanguageModelV3 } = await import('ai/test');
  const model = new MockLanguageModelV3({
    doGenerate: async (options) => {
      hoisted.calls.push({ maxOutputTokens: options.maxOutputTokens });
      return {
        content: [{ type: 'text', text: 'ok' }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } },
        warnings: [],
      };
    },
  });
  return { createGroq: () => () => model };
});

const DAILY_CREDITS = 5;
const RUN_CALLS = 3;
const TYPED_FIELDS = ['text'];
const FORGED_RUN = '3f0c1d52-6a53-4b8e-9d52-0a9d5f6b7c11';

let nextClient = 0;

const ok = aiRoute(async () => Response.json({ ok: true }));
const batched = aiRoute(async () => Response.json({ ok: true }), { maxRunCalls: RUN_CALLS });
const typed = aiRoute(async ({ body }) => Response.json({ received: Object.keys(body) }), { typedFields: TYPED_FIELDS });
const failing = aiRoute(
  async () => {
    throw new HttpError(502, 'The AI returned an unusable answer');
  },
  { maxRunCalls: RUN_CALLS }
);

const newClient = (): string => `10.0.0.${++nextClient}`;

const call = (route: typeof ok, client: string, run?: string): Promise<Response> =>
  route(
    new Request('http://localhost/api/ai/x', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-mailflow-demo': '1',
        'x-forwarded-for': client,
        ...(run ? { [AI_RUN_HEADER]: run } : {}),
      },
      body: '{}',
    })
  );

const callAsUser = (route: typeof ok, client: string, body: Record<string, unknown> = {}): Promise<Response> =>
  route(
    new Request('http://localhost/api/ai/x', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': client, authorization: 'Bearer ya29.not-ours' },
      body: JSON.stringify(body),
    })
  );

const errorOf = async (response: Response): Promise<string> => ((await response.json()) as { error: string }).error;

const left = (response: Response): number => Number(response.headers.get(AI_CREDIT_HEADERS.remaining));

beforeAll(() => {
  process.env.GROQ_API_KEY = 'test-key';
  process.env.AI_DAILY_CREDITS = String(DAILY_CREDITS);
  process.env.TRUSTED_PROXY_HOPS = '1';
});

describe('aiRoute credits', () => {
  it('charges every request of a route that does not allow runs, whatever run id it sends', async () => {
    const client = newClient();
    const first = await call(ok, client, FORGED_RUN);
    const second = await call(ok, client, first.headers.get(AI_RUN_HEADER) ?? FORGED_RUN);
    expect(first.headers.get(AI_RUN_HEADER)).toBeNull();
    expect(left(second)).toBe(DAILY_CREDITS - 2);
  });

  it('issues a run id on a route that allows runs and charges the later requests nothing', async () => {
    const client = newClient();
    const first = await call(batched, client);
    const run = first.headers.get(AI_RUN_HEADER) ?? '';
    expect(run).not.toBe('');
    const second = await call(batched, client, run);
    expect(left(first)).toBe(DAILY_CREDITS - 1);
    expect(left(second)).toBe(DAILY_CREDITS - 1);
    expect(second.headers.get(AI_RUN_HEADER)).toBe(run);
  });

  it('opens a new credit for a forged run id and issues its own id', async () => {
    const client = newClient();
    const response = await call(batched, client, FORGED_RUN);
    expect(left(response)).toBe(DAILY_CREDITS - 1);
    expect(response.headers.get(AI_RUN_HEADER)).not.toBe(FORGED_RUN);
    expect(left(await call(batched, client, FORGED_RUN))).toBe(DAILY_CREDITS - 2);
  });

  it('does not let another caller use the run id of a caller', async () => {
    const run = (await call(batched, newClient())).headers.get(AI_RUN_HEADER) ?? '';
    expect(left(await call(batched, newClient(), run))).toBe(DAILY_CREDITS - 1);
  });

  it('stops giving free requests once the run reaches its cap', async () => {
    const client = newClient();
    const run = (await call(batched, client)).headers.get(AI_RUN_HEADER) ?? '';
    let last = await call(batched, client, run);
    for (let request = 2; request < RUN_CALLS; request++) last = await call(batched, client, run);
    expect(left(last)).toBe(DAILY_CREDITS - 1);
    const beyond = await call(batched, client, run);
    expect(left(beyond)).toBe(DAILY_CREDITS - 2);
    expect(beyond.headers.get(AI_RUN_HEADER)).not.toBe(run);
  });

  it('refunds the credit and issues no run id when the opening request fails', async () => {
    const response = await call(failing, newClient());
    expect(response.status).toBe(502);
    expect(left(response)).toBe(DAILY_CREDITS);
    expect(response.headers.get(AI_RUN_HEADER)).toBeNull();
  });
});

describe('aiRoute callers without a demo header', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('never contacts Google and ignores any bearer token it is sent', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const response = await callAsUser(typed, newClient(), { text: 'star hikes' });
    expect(response.status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('turns away a route that was not opened to typed text', async () => {
    const response = await callAsUser(ok, newClient());
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe(AI_ERROR.deviceOnly);
  });

  it('accepts only the listed fields on a typed route', async () => {
    const response = await callAsUser(typed, newClient(), { text: 'star hikes' });
    expect(await response.json()).toStrictEqual({ received: ['text'] });
  });

  it.each([
    { text: 'star hikes', labels: ['Private client work'] },
    { text: 'star hikes', emails: [{ from: 'a@b.c', subject: 'hi', snippet: 'secret' }] },
    { threadNewestFirst: [] },
  ])('rejects mail fields on a typed route: %j', async (body) => {
    const response = await callAsUser(typed, newClient(), body);
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe(AI_ERROR.mailRejected);
  });

  it('still lets demo callers send everything the route understands', async () => {
    const response = await call(typed, newClient());
    expect(response.status).toBe(200);
  });

  it('counts one allowance per client address for signed-in callers and demo visitors together', async () => {
    const client = newClient();
    await callAsUser(typed, client, { text: 'a' });
    const demo = await call(typed, client);
    expect(left(demo)).toBe(DAILY_CREDITS - 2);
    expect(left(await callAsUser(typed, newClient(), { text: 'a' }))).toBe(DAILY_CREDITS - 1);
  });

  it('answers 429 once the address has used its credits', async () => {
    const client = newClient();
    for (let used = 0; used < DAILY_CREDITS; used++) await callAsUser(typed, client, { text: 'a' });
    const response = await callAsUser(typed, client, { text: 'a' });
    expect(response.status).toBe(429);
    expect(await errorOf(response)).toBe(AI_ERROR.creditsExhausted);
  });
});

const generating = (maxOutputTokens?: number) =>
  aiRoute(
    async ({ model }) => {
      await generateText({ model, prompt: 'hi', maxOutputTokens });
      return Response.json({ ok: true });
    },
    { typedFields: TYPED_FIELDS }
  );

const distinctClient = (index: number): string => `10.${Math.floor(index / 250) + 1}.0.${(index % 250) + 1}`;

describe('aiRoute output cap', () => {
  it.each([
    ['a request for far more output than allowed', GLOBAL_LIMITS.maxOutputTokens * 100],
    ['a request that sets no limit', undefined],
  ])('caps the output of a signed-in caller for %s', async (_name, requested) => {
    hoisted.calls.length = 0;
    const response = await callAsUser(generating(requested), newClient(), { text: 'a' });
    expect(response.status).toBe(200);
    expect(hoisted.calls[hoisted.calls.length - 1]?.maxOutputTokens).toBe(GLOBAL_LIMITS.maxOutputTokens);
  });

  it('leaves a smaller request alone', async () => {
    hoisted.calls.length = 0;
    await callAsUser(generating(50), newClient(), { text: 'a' });
    expect(hoisted.calls[hoisted.calls.length - 1]?.maxOutputTokens).toBe(50);
  });
});

describe('aiRoute kill switch', () => {
  afterEach(() => {
    delete process.env.MAILFLOW_AI;
    delete process.env.MAILFLOW_DEMO_AI;
  });

  it.each(['MAILFLOW_AI', 'MAILFLOW_DEMO_AI'])('turns away signed-in callers when %s is off', async (name) => {
    process.env[name] = 'off';
    const response = await callAsUser(typed, newClient(), { text: 'a' });
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe(AI_ERROR.aiOff);
  });

  it('turns away demo callers with the demo message', async () => {
    process.env.MAILFLOW_AI = 'off';
    const response = await call(typed, newClient());
    expect(await errorOf(response)).toBe(AI_ERROR.demoOff);
  });
});

describe('aiRoute global budget', () => {
  it('counts signed-in callers against the same global cap as demo visitors, so many addresses cannot go past it', async () => {
    let status = 200;
    let sent = 0;
    while (status === 200 && sent <= GLOBAL_LIMITS.globalRequestsPerWindow) {
      status = (await callAsUser(typed, distinctClient(sent), { text: 'a' })).status;
      sent += 1;
    }
    expect(status).toBe(429);
    expect(sent).toBeLessThanOrEqual(GLOBAL_LIMITS.globalRequestsPerWindow);
    expect((await call(typed, distinctClient(sent + 1))).status).toBe(429);
  });
});
