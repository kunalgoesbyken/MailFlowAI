import { AISDKError, APICallError, Output, RetryError, generateText, type LanguageModel } from 'ai';
import type { z } from 'zod';
import { HttpError } from '@/lib/http-error';

const AI_CALL_LIMITS = {
  timeoutMs: 30_000,
  retries: 1,
} as const;

const REJECTED_KEY_STATUSES = new Set([401, 403]);
const RATE_LIMITED_STATUS = 429;

type ProviderOptions = Parameters<typeof generateText>[0]['providerOptions'];

type RunObjectOptions<Schema extends z.ZodTypeAny> = {
  model: LanguageModel;
  schema: Schema;
  system: string;
  prompt: string;
  temperature: number;
  maxOutputTokens?: number;
  providerOptions?: ProviderOptions;
};

export const parseBody = <Schema extends z.ZodTypeAny>(schema: Schema, body: unknown): z.output<Schema> => {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  if (result.error.issues.some((issue) => issue.code === 'too_big')) {
    throw new HttpError(413, 'Request is too large');
  }
  throw new HttpError(400, 'Invalid request');
};

export const keepKnown = <T extends { id: string }>(items: readonly T[], known: readonly { id: string }[]): T[] => {
  const pending = new Set(known.map((entry) => entry.id));
  return items.filter((item) => pending.delete(item.id));
};

export const toAiHttpError = (thrown: unknown): HttpError | null => {
  if (thrown instanceof HttpError) return thrown;
  const error = RetryError.isInstance(thrown) ? thrown.lastError : thrown;
  if (error instanceof Error && error.name === 'TimeoutError') {
    return new HttpError(504, 'The AI took too long to answer');
  }
  if (APICallError.isInstance(error) && error.statusCode === RATE_LIMITED_STATUS) {
    return new HttpError(429, 'The AI provider is rate limited');
  }
  if (APICallError.isInstance(error) && error.statusCode !== undefined && REJECTED_KEY_STATUSES.has(error.statusCode)) {
    return new HttpError(502, 'The AI provider rejected the API key');
  }
  if (AISDKError.isInstance(error)) return new HttpError(502, 'The AI returned an unusable answer');
  return null;
};

export const isUpstreamFailure = ({ status }: HttpError): boolean => status >= 500 || status === RATE_LIMITED_STATUS;

export const runObject = async <Schema extends z.ZodTypeAny>({
  schema,
  ...options
}: RunObjectOptions<Schema>): Promise<z.output<Schema>> => {
  const { output } = await generateText({
    ...options,
    output: Output.object({ schema }),
    maxRetries: AI_CALL_LIMITS.retries,
    abortSignal: AbortSignal.timeout(AI_CALL_LIMITS.timeoutMs),
  });
  return output as z.output<Schema>;
};
