import { APICallError, RetryError } from 'ai';
import { AI_ERROR } from '@/lib/ai-errors';

const CODE_BY_PROVIDER_STATUS = new Map<number, string>([
  [429, AI_ERROR.rateLimited],
  [401, AI_ERROR.unauthorized],
]);

export const toStreamError = (error: unknown): string => {
  console.error('Chat stream error:', error instanceof Error ? error.name : 'unknown');
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  const status = APICallError.isInstance(cause) ? cause.statusCode : undefined;
  return (status !== undefined && CODE_BY_PROVIDER_STATUS.get(status)) || AI_ERROR.failed;
};
