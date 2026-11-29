import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { LOCAL_AI_ERROR, isLocalAiError } from './errors';
import { installFakeModel, removeFakeModel } from './fake-language-model';
import { toResponseConstraint } from './json-schema';
import { runLocal, runLocalVariants } from './run';

const schema = z.object({ results: z.array(z.object({ id: z.number().int(), category: z.enum(['fyi', 'promo']) })) });

const request = { system: 'sort mail', schema, prompt: '<emails>[[1,"a","b","c"]]</emails>' };

afterEach(removeFakeModel);

describe('toResponseConstraint', () => {
  it('turns a zod schema into plain JSON schema without the draft marker', () => {
    const constraint = toResponseConstraint(schema);
    expect(constraint).not.toHaveProperty('$schema');
    expect(constraint).toMatchObject({
      type: 'object',
      properties: { results: { type: 'array', items: { properties: { id: { type: 'integer' }, category: { enum: ['fyi', 'promo'] } } } } },
    });
  });
});

describe('runLocal', () => {
  it('sends the schema as responseConstraint, the system prompt as initial prompt, and parses the answer', async () => {
    const fake = installFakeModel({ responses: ['{"results":[{"id":1,"category":"fyi"}]}'] });
    await expect(runLocal(request)).resolves.toEqual({ results: [{ id: 1, category: 'fyi' }] });
    expect(fake.systems).toEqual(['sort mail']);
    expect(fake.prompts).toHaveLength(1);
    expect(fake.prompts[0].responseConstraint).toEqual(toResponseConstraint(schema));
    expect(fake.destroyed).toBe(1);
  });

  it('reports an answer that breaks the schema as unreadable and still frees the session', async () => {
    const fake = installFakeModel({ responses: ['{"results":[{"id":"x","category":"nope"}]}'] });
    await expect(runLocal(request)).rejects.toSatisfy((error) => isLocalAiError(error, LOCAL_AI_ERROR.badOutput));
    expect(fake.destroyed).toBe(1);
  });

  it('reports text that is not JSON as unreadable', async () => {
    installFakeModel({ responses: ['sure, here you go'] });
    await expect(runLocal(request)).rejects.toSatisfy((error) => isLocalAiError(error, LOCAL_AI_ERROR.badOutput));
  });

  it('says on-device AI is unsupported when the browser has no model', async () => {
    removeFakeModel();
    await expect(runLocal(request)).rejects.toSatisfy((error) => isLocalAiError(error, LOCAL_AI_ERROR.unsupported));
  });

  it('stops before asking the model when already aborted', async () => {
    const fake = installFakeModel({ responses: ['{}'] });
    const controller = new AbortController();
    controller.abort();
    await expect(runLocal({ ...request, signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(fake.prompts).toHaveLength(0);
  });
});

describe('runLocalVariants', () => {
  it('uses the first variant that fits in the context window and skips larger ones', async () => {
    const fake = installFakeModel({ contextWindow: 1400, responses: ['{"results":[]}'] });
    const big = 'x'.repeat(4000);
    const small = 'y'.repeat(100);
    await runLocalVariants({ system: 's', schema, variants: [big, small] });
    expect(fake.prompts.map((prompt) => prompt.input)).toEqual([small]);
  });

  it('fails with a too-large error when no variant fits', async () => {
    installFakeModel({ contextWindow: 1100 });
    const error = await runLocalVariants({ system: 's', schema, variants: ['x'.repeat(4000), 'y'.repeat(2000)] }).catch((caught: unknown) => caught);
    expect(isLocalAiError(error, LOCAL_AI_ERROR.tooLarge)).toBe(true);
  });

  it('falls through to the next variant when the model itself reports quota exceeded', async () => {
    const fake = installFakeModel({ responses: ['{"results":[]}'] });
    const original = fake.api.create;
    let first = true;
    fake.api.create = async (options) => {
      const session = await original(options);
      const prompt = session.prompt;
      session.prompt = async (input, promptOptions) => {
        if (first) {
          first = false;
          throw Object.assign(new Error('too big'), { name: 'QuotaExceededError' });
        }
        return prompt(input, promptOptions);
      };
      return session;
    };
    await expect(runLocalVariants({ system: 's', schema, variants: ['a', 'b'] })).resolves.toEqual({ results: [] });
  });
});
