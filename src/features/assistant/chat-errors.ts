import { APICallError, RetryError } from 'ai';

export const CHAT_ERROR = {
  rateLimited: 'rate_limited',
  unauthorized: 'unauthorized',
  failed: 'Assistant request failed',
  demoLimited: 'The demo assistant limit is reached for now. Add your own free Groq key to keep going.',
  demoKeyRequired: 'The demo assistant is not available here. Add your own free Groq key to try AI.',
} as const;

const CODE_BY_PROVIDER_STATUS = new Map<number, string>([
  [429, CHAT_ERROR.rateLimited],
  [401, CHAT_ERROR.unauthorized],
]);

export const toStreamError = (error: unknown): string => {
  console.error('Chat stream error:', error instanceof Error ? error.name : 'unknown');
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  const status = APICallError.isInstance(cause) ? cause.statusCode : undefined;
  return (status !== undefined && CODE_BY_PROVIDER_STATUS.get(status)) || CHAT_ERROR.failed;
};

export const chatFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if (response.ok) return response;
  const body: unknown = await response.json().catch(() => null);
  const message = typeof body === 'object' && body !== null && 'error' in body ? body.error : null;
  throw new Error(typeof message === 'string' ? message : CHAT_ERROR.failed);
};

type ChatErrorNotice = { text: string; suggestKey: boolean };

export const describeChatError = (message: string, hasOwnKey: boolean): ChatErrorNotice => {
  switch (message) {
    case CHAT_ERROR.rateLimited:
      return hasOwnKey
        ? { text: 'Groq rate limit reached for your key. Wait a moment and try again.', suggestKey: false }
        : { text: 'The shared assistant is rate limited right now. Add your own free Groq key to keep going.', suggestKey: true };
    case CHAT_ERROR.unauthorized:
      return hasOwnKey
        ? { text: 'Groq rejected your key. Check it or replace it.', suggestKey: true }
        : { text: 'The shared assistant key was rejected. Add your own free Groq key to keep going.', suggestKey: true };
    case CHAT_ERROR.demoLimited:
    case CHAT_ERROR.demoKeyRequired:
      return { text: message, suggestKey: true };
    default:
      return { text: message, suggestKey: false };
  }
};
