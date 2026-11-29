import { beforeAll, describe, expect, it } from 'vitest';
import { AI_CREDIT_HEADERS, AI_RUN_HEADER } from './ai-credit-headers';
import { HttpError } from './errors';
import { aiRoute } from './ai-route';

const DAILY_CREDITS = 5;
const RUN_CALLS = 3;
const FORGED_RUN = '3f0c1d52-6a53-4b8e-9d52-0a9d5f6b7c11';

let nextClient = 0;

const ok = aiRoute(async () => Response.json({ ok: true }));
const batched = aiRoute(async () => Response.json({ ok: true }), { maxRunCalls: RUN_CALLS });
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
