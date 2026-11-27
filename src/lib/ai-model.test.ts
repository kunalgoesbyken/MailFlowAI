import { APICallError, NoObjectGeneratedError, RetryError } from 'ai';
import { MockLanguageModelV3 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AI_CALL_LIMITS, keepKnown, parseBody, runObject, toAiHttpError } from './ai-model';
import { HttpError } from './chat-guard';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

const modelAnswering = (text: string) =>
  new MockLanguageModelV3({
    doGenerate: async () => ({
      content: [{ type: 'text', text }],
      finishReason: { unified: 'stop', raw: 'stop' },
      usage,
      warnings: [],
    }),
  });

const apiError = (statusCode: number) =>
  new APICallError({ message: 'provider', url: 'https://api.groq.com', requestBodyValues: {}, statusCode });

const status = (fn: () => unknown): number => {
  try {
    fn();
  } catch (error) {
    if (error instanceof HttpError) return error.status;
    throw error;
  }
  throw new Error('expected an HttpError');
};

describe('parseBody', () => {
  const schema = z.object({ text: z.string().max(5), n: z.number() });

  it('returns parsed data', () => {
    expect(parseBody(schema, { text: 'hi', n: 1 })).toStrictEqual({ text: 'hi', n: 1 });
  });

  it('answers 413 when a size limit was exceeded and 400 for any other problem', () => {
    expect(status(() => parseBody(schema, { text: 'too long text', n: 1 }))).toBe(413);
    expect(status(() => parseBody(schema, { text: 'ok', n: 'x' }))).toBe(400);
    expect(status(() => parseBody(schema, null))).toBe(400);
  });
});

describe('keepKnown', () => {
  const known = [{ id: 'a' }, { id: 'b' }];

  it('drops ids the model invented', () => {
    expect(keepKnown([{ id: 'a' }, { id: 'zzz' }], known)).toStrictEqual([{ id: 'a' }]);
  });

  it('keeps only the first answer per id', () => {
    expect(keepKnown([{ id: 'a', n: 1 }, { id: 'a', n: 2 }], known)).toStrictEqual([{ id: 'a', n: 1 }]);
  });

  it('handles an empty answer', () => {
    expect(keepKnown([], known)).toStrictEqual([]);
  });
});

describe('toAiHttpError', () => {
  it.each([
    [429, 429],
    [401, 502],
    [403, 502],
    [500, 502],
  ])('maps a provider %s to %s', (providerStatus, expected) => {
    expect(toAiHttpError(apiError(providerStatus))?.status).toBe(expected);
  });

  it('looks through retries to the last provider error', () => {
    const retried = new RetryError({ message: 'retried', reason: 'maxRetriesExceeded', errors: [apiError(500), apiError(429)] });
    expect(toAiHttpError(retried)?.status).toBe(429);
  });

  it('maps timeouts to 504', () => {
    expect(toAiHttpError(new DOMException('slow', 'TimeoutError'))?.status).toBe(504);
  });

  it('passes HttpErrors through and leaves unknown errors to the caller', () => {
    const own = new HttpError(422, 'nope');
    expect(toAiHttpError(own)).toBe(own);
    expect(toAiHttpError(new Error('crash'))).toBeNull();
  });
});

describe('runObject', () => {
  const schema = z.object({ answer: z.string() });

  it('returns the parsed object and sends the system prompt, prompt and settings', async () => {
    const model = modelAnswering('{"answer":"ok"}');
    const output = await runObject({ model, schema, system: 'SYSTEM', prompt: 'PROMPT', temperature: 0, maxOutputTokens: 42 });
    expect(output).toStrictEqual({ answer: 'ok' });
    const [call] = model.doGenerateCalls;
    expect(call.temperature).toBe(0);
    expect(call.maxOutputTokens).toBe(42);
    expect(call.abortSignal).toBeInstanceOf(AbortSignal);
    expect(JSON.stringify(call.prompt)).toContain('SYSTEM');
    expect(JSON.stringify(call.prompt)).toContain('PROMPT');
  });

  it('throws an error the route boundary maps to 502 when the output does not match the schema', async () => {
    const thrown = await runObject({ model: modelAnswering('{"other":1}'), schema, system: 's', prompt: 'p', temperature: 0 }).catch(
      (error: unknown) => error
    );
    expect(NoObjectGeneratedError.isInstance(thrown)).toBe(true);
    expect(toAiHttpError(thrown)?.status).toBe(502);
  });

  it('retries a failing provider call the configured number of times', async () => {
    const model = new MockLanguageModelV3({
      doGenerate: async () => {
        throw new APICallError({ ...apiError(500), message: 'down', isRetryable: true });
      },
    });
    await runObject({ model, schema, system: 's', prompt: 'p', temperature: 0 }).catch(() => undefined);
    expect(model.doGenerateCalls).toHaveLength(AI_CALL_LIMITS.retries + 1);
  });
});
