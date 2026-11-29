import type { z } from 'zod';
import { LOCAL_AI_ERROR, LocalAiError, isQuotaExceeded, toLocalAiError } from './errors';
import { toResponseConstraint } from './json-schema';
import { fitsInContext } from './quota';
import { openSession } from './session';
import type { LanguageModelSession } from './prompt-api';

export type LocalRequest<Output> = {
  system: string;
  schema: z.ZodType<Output, z.ZodTypeDef, unknown>;
  signal?: AbortSignal;
};

export type LocalVariantsRequest<Output> = LocalRequest<Output> & { variants: string[] };

export type LocalPromptRequest<Output> = LocalRequest<Output> & { prompt: string };

const parseOutput = <Output>(raw: string, schema: LocalRequest<Output>['schema']): Output => {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new LocalAiError(LOCAL_AI_ERROR.badOutput);
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new LocalAiError(LOCAL_AI_ERROR.badOutput);
  return parsed.data;
};

const promptFirstFitting = async (
  session: LanguageModelSession,
  variants: string[],
  options: { responseConstraint: object; signal?: AbortSignal }
): Promise<string> => {
  for (const variant of variants) {
    if (!(await fitsInContext(session, variant, options))) continue;
    try {
      return await session.prompt(variant, options);
    } catch (error) {
      if (!isQuotaExceeded(error)) throw error;
    }
  }
  throw new LocalAiError(LOCAL_AI_ERROR.tooLarge);
};

export const runLocalVariants = async <Output>({ system, schema, signal, variants }: LocalVariantsRequest<Output>): Promise<Output> => {
  signal?.throwIfAborted();
  let session: LanguageModelSession | null = null;
  try {
    session = await openSession({ system });
    const raw = await promptFirstFitting(session, variants, { responseConstraint: toResponseConstraint(schema), signal });
    return parseOutput(raw, schema);
  } catch (error) {
    throw toLocalAiError(error);
  } finally {
    session?.destroy();
  }
};

export const runLocal = <Output>({ prompt, ...request }: LocalPromptRequest<Output>): Promise<Output> =>
  runLocalVariants({ ...request, variants: [prompt] });
