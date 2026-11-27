import { APICallError, RetryError, generateObject } from 'ai';
import type { z } from 'zod';
import { HttpError } from '@/lib/chat-guard';
import type { AiRequest } from '@/lib/ai-route';
import { VOICE_LIMITS } from '../limits';

type RunObjectOptions<Schema extends z.ZodTypeAny> = {
  model: AiRequest['model'];
  schema: Schema;
  system: string;
  prompt: string;
  temperature: number;
};

const REJECTED_KEY_STATUSES = [401, 403];

const toHttpError = (thrown: unknown): HttpError => {
  if (thrown instanceof HttpError) return thrown;
  const error = RetryError.isInstance(thrown) ? thrown.lastError : thrown;
  if (APICallError.isInstance(error) && error.statusCode === 429) {
    return new HttpError(429, 'The AI provider is rate limited');
  }
  if (APICallError.isInstance(error) && error.statusCode && REJECTED_KEY_STATUSES.includes(error.statusCode)) {
    return new HttpError(502, 'The AI provider rejected the API key');
  }
  if (error instanceof Error && error.name === 'TimeoutError') {
    return new HttpError(504, 'The AI took too long to answer');
  }
  console.error('Voice model error:', error instanceof Error ? error.name : 'unknown');
  return new HttpError(502, 'The AI returned an unusable answer');
};

export const runObject = async <Schema extends z.ZodTypeAny>({
  model,
  schema,
  system,
  prompt,
  temperature,
}: RunObjectOptions<Schema>): Promise<z.output<Schema>> => {
  try {
    const { object } = await generateObject({
      model,
      schema,
      system,
      prompt,
      temperature,
      maxRetries: VOICE_LIMITS.modelRetries,
      abortSignal: AbortSignal.timeout(VOICE_LIMITS.modelTimeoutMs),
    });
    return object as z.output<Schema>;
  } catch (error) {
    throw toHttpError(error);
  }
};
