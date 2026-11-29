import { APICallError, RetryError } from 'ai';
import { rateLimitCode } from '@/lib/ai-model';
import { AI_ERROR } from '@/lib/ai-errors';

const RATE_LIMITED_STATUS = 429;
const UNAUTHORIZED_STATUS = 401;

export const toStreamError = (error: unknown): string => {
  console.error('Chat stream error:', error instanceof Error ? error.name : 'unknown');
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  if (!APICallError.isInstance(cause)) return AI_ERROR.failed;
  if (cause.statusCode === RATE_LIMITED_STATUS) return rateLimitCode(cause);
  return cause.statusCode === UNAUTHORIZED_STATUS ? AI_ERROR.unauthorized : AI_ERROR.failed;
};
