import { AISDKError, APICallError, Output, RetryError, generateText, type LanguageModel } from 'ai';
import type { z } from 'zod';
import { AI_ERROR } from '@/lib/ai-errors';
import { HttpError } from '@/lib/errors';

const AI_CALL_LIMITS = {
  timeoutMs: 30_000,
  retries: 1,
} as const;

const REJECTED_KEY_STATUSES = new Set([401, 403]);
const RATE_LIMITED_STATUS = 429;
const RETRY_AFTER_HEADER = 'retry-after';
const LONG_WAIT_SECONDS = 15 * 60;

type ProviderOptions = Parameters<typeof generateText>[0]['providerOptions'];

const LOW_REASONING: ProviderOptions = { groq: { reasoningEffort: 'low' } };

type RunObjectOptions<Schema extends z.ZodTypeAny> = {
  model: LanguageModel;
  schema: Schema;
  system: string;
  prompt: string;
  temperature: number;
  maxOutputTokens: number;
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

export const rateLimitCode = (error: APICallError): string =>
  Number(error.responseHeaders?.[RETRY_AFTER_HEADER]) > LONG_WAIT_SECONDS ? AI_ERROR.capacity : AI_ERROR.busy;

export const toNumberedRows = <Item>(items: readonly Item[], toRow: (item: Item) => unknown[]): unknown[][] =>
  items.map((item, index) => [index + 1, ...toRow(item)]);

export const resolveRowIds = <Result extends { id: number }>(
  results: readonly Result[],
  known: readonly { id: string }[]
): (Omit<Result, 'id'> & { id: string })[] =>
  keepKnown(
    results.flatMap(({ id, ...rest }) => {
      const realId = known[id - 1]?.id;
      return realId === undefined ? [] : [{ ...rest, id: realId }];
    }),
    known
  );

export const toAiHttpError = (thrown: unknown): HttpError | null => {
  if (thrown instanceof HttpError) return thrown;
  const error = RetryError.isInstance(thrown) ? thrown.lastError : thrown;
  if (error instanceof Error && error.name === 'TimeoutError') {
    return new HttpError(504, 'The AI took too long to answer');
  }
  if (APICallError.isInstance(error) && error.statusCode === RATE_LIMITED_STATUS) {
    return new HttpError(429, rateLimitCode(error));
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
    providerOptions: LOW_REASONING,
    ...options,
    output: Output.object({ schema }),
    maxRetries: AI_CALL_LIMITS.retries,
    abortSignal: AbortSignal.timeout(AI_CALL_LIMITS.timeoutMs),
  });
  return output as z.output<Schema>;
};
