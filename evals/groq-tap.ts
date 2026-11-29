import { vi } from 'vitest';

const GROQ_HOST = 'api.groq.com';
const CHARS_PER_TOKEN = 4;
const DATA_PREFIX = 'data:';
const DUMP = Boolean(process.env.EVAL_DUMP);

export type FeatureUsage = {
  feature: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  maxOutputTokens: number | null;
  live: boolean;
};

type Usage = { prompt_tokens?: number; completion_tokens?: number };

type Tap = { usage: FeatureUsage[]; measure: <T>(feature: string, run: () => Promise<T>) => Promise<T>; restore: () => void };

const isGroq = (input: RequestInfo | URL): boolean => new URL(input instanceof Request ? input.url : String(input)).host === GROQ_HOST;

const estimateTokens = (text: string): number => Math.ceil(text.length / CHARS_PER_TOKEN);

const usageOf = (payload: unknown): Usage | null => {
  if (typeof payload !== 'object' || payload === null) return null;
  const record = payload as { usage?: Usage; x_groq?: { usage?: Usage } };
  return record.usage ?? record.x_groq?.usage ?? null;
};

const readUsage = (text: string): Usage => {
  const total: Usage = {};
  const lines = text.startsWith(DATA_PREFIX) || text.includes(`\n${DATA_PREFIX}`) ? text.split('\n') : [text];
  for (const line of lines) {
    const raw = line.startsWith(DATA_PREFIX) ? line.slice(DATA_PREFIX.length).trim() : line.trim();
    if (!raw.startsWith('{')) continue;
    try {
      const found = usageOf(JSON.parse(raw));
      if (found) Object.assign(total, found);
    } catch {
      continue;
    }
  }
  return total;
};

const offlineResponse = (stream: boolean): Response =>
  stream
    ? new Response(`${DATA_PREFIX} ${JSON.stringify({ choices: [{ index: 0, delta: { content: 'ok' } }] })}\n\n${DATA_PREFIX} [DONE]\n\n`, {
        headers: { 'content-type': 'text/event-stream' },
      })
    : Response.json({ choices: [{ index: 0, message: { role: 'assistant', content: '{}' }, finish_reason: 'stop' }] });

export const tapGroq = (live: boolean): Tap => {
  const realFetch = globalThis.fetch;
  const usage: FeatureUsage[] = [];
  let current: FeatureUsage | null = null;

  const record = (body: string, used: Usage | null): void => {
    if (!current) return;
    if (DUMP) console.log(`--- ${current.feature}
${body}`);
    const parsed = JSON.parse(body) as { max_tokens?: number; max_completion_tokens?: number };
    current.requests += 1;
    current.inputTokens += used?.prompt_tokens ?? estimateTokens(body);
    current.outputTokens += used?.completion_tokens ?? 0;
    current.maxOutputTokens = Math.max(current.maxOutputTokens ?? 0, parsed.max_completion_tokens ?? parsed.max_tokens ?? 0) || null;
  };

  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (!isGroq(input)) return realFetch(input, init);
    const body = String(init?.body ?? '');
    const stream = (JSON.parse(body) as { stream?: boolean }).stream === true;
    if (!live) {
      record(body, null);
      return offlineResponse(stream);
    }
    const response = await realFetch(input, init);
    record(body, readUsage(await response.clone().text()));
    return response;
  });

  return {
    usage,
    async measure(feature, run) {
      current = { feature, requests: 0, inputTokens: 0, outputTokens: 0, maxOutputTokens: null, live };
      usage.push(current);
      return run();
    },
    restore: () => vi.unstubAllGlobals(),
  };
};
