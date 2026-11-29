import { AiError } from './ai-client';

export class UserFacingError extends Error {}

const GROQ_KEY_HINT = 'If you added your own Groq key, check that it is correct.';

const MESSAGES_BY_STATUS: Record<number, string> = {
  400: `The request was rejected. ${GROQ_KEY_HINT}`,
  401: 'Your Google session expired. Sign in again.',
  403: 'The demo AI limit is reached or it is turned off here. Add your own free Groq key to keep going.',
  413: 'That is too much text for one request. Try a smaller part.',
  429: 'Too many AI requests. Wait a moment and try again.',
  500: `AI is not available right now. You can add your own Groq key to use it. ${GROQ_KEY_HINT}`,
  502: `The AI service failed. Try again. ${GROQ_KEY_HINT}`,
  503: 'Could not check your Google session. Try again.',
  504: 'The AI took too long to answer. Try again.',
};

const FALLBACK_MESSAGE = 'Something went wrong. Try again.';

export const describeAiError = (error: unknown): string => {
  if (error instanceof UserFacingError) return error.message;
  if (error instanceof AiError) return MESSAGES_BY_STATUS[error.status] ?? FALLBACK_MESSAGE;
  return FALLBACK_MESSAGE;
};
