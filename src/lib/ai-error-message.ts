import { AI_ERROR } from './ai-errors';
import { creditsUsedMessage, useAiCredits } from './ai-credits-store';
import { AiError, UserFacingError } from './errors';

const NOT_CONFIGURED_MESSAGE = 'AI is not configured on this server.';
const DEVICE_ONLY_MESSAGE = 'Your mail never goes to the MailFlowAI server, so this runs on your device only.';
const MAIL_REJECTED_MESSAGE = 'This request carried mail content, which the MailFlowAI server does not accept.';
const BUSY_MESSAGE = 'AI is busy, try again in a minute.';
const CAPACITY_MESSAGE = 'AI has hit its limit for now. Try again later.';

const MESSAGES_BY_STATUS: Record<number, string> = {
  400: 'The request was rejected.',
  403: 'The demo AI limit is reached or it is turned off here.',
  413: 'That is too much text for one request. Try a smaller part.',
  429: 'Too many AI requests. Wait a moment and try again.',
  500: 'AI is not available right now. Try again later.',
  502: 'The AI service failed. Try again.',
  503: 'AI is not available right now. Try again later.',
  504: 'The AI took too long to answer. Try again.',
};

const FALLBACK_MESSAGE = 'Something went wrong. Try again.';

export const describeAiCode = (code: string): string | null => {
  if (code === AI_ERROR.notConfigured) return NOT_CONFIGURED_MESSAGE;
  if (code === AI_ERROR.deviceOnly) return DEVICE_ONLY_MESSAGE;
  if (code === AI_ERROR.mailRejected) return MAIL_REJECTED_MESSAGE;
  if (code === AI_ERROR.busy) return BUSY_MESSAGE;
  if (code === AI_ERROR.capacity) return CAPACITY_MESSAGE;
  if (code === AI_ERROR.creditsMisconfigured) return `${code}.`;
  if (code === AI_ERROR.creditsExhausted) return creditsUsedMessage(useAiCredits.getState().resetAt);
  return null;
};

export const describeAiError = (error: unknown, fallback: string = FALLBACK_MESSAGE): string => {
  if (error instanceof UserFacingError) return error.message;
  if (error instanceof AiError) return describeAiCode(error.message) ?? MESSAGES_BY_STATUS[error.status] ?? fallback;
  return fallback;
};
