import { aiFetch } from '@/lib/ai-client';
import { describeAiCode } from '@/lib/ai-error-message';
import { AI_ERROR } from '@/lib/ai-errors';

export const chatFetch: typeof fetch = async (input, init) => {
  const response = await aiFetch(input, init);
  if (response.ok) return response;
  const body: unknown = await response.json().catch(() => null);
  const message = typeof body === 'object' && body !== null && 'error' in body ? body.error : null;
  throw new Error(typeof message === 'string' ? message : AI_ERROR.failed);
};

const NOTICE_BY_CODE = new Map<string, string>([
  [AI_ERROR.rateLimited, 'The assistant is rate limited right now. Wait a moment and try again.'],
  [AI_ERROR.unauthorized, 'The assistant could not authenticate with the AI provider. Try again later.'],
]);

export const describeChatError = (message: string): string =>
  NOTICE_BY_CODE.get(message) ?? describeAiCode(message) ?? message;
