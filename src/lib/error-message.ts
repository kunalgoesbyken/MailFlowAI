import { toast, type ExternalToast } from 'sonner';
import { isHTTPError, isNetworkError, isTimeoutError, type HTTPError } from 'ky';
import { describeAiError } from './ai-error-message';
import { AiError, GmailApiError, UserFacingError } from './errors';

const NETWORK_MESSAGE = 'Could not reach the server. Check your connection and try again.';
const TIMEOUT_MESSAGE = 'The request took too long. Try again.';
const GMAIL_SERVER_MESSAGE = 'Gmail is having trouble right now. Try again in a moment.';
const SERVER_ERROR_FROM = 500;

const GMAIL_MESSAGES_BY_STATUS: Record<number, string> = {
  401: 'Your Google session expired. Sign in again.',
  403: 'Google refused this request. Check that MailFlow still has access to your mailbox.',
  404: 'That item no longer exists in your mailbox.',
  429: 'Google is limiting requests right now. Wait a moment and try again.',
};

const isGmailFailure = (error: unknown): error is GmailApiError | HTTPError =>
  error instanceof GmailApiError || isHTTPError(error);

const statusOf = (error: GmailApiError | HTTPError): number | undefined =>
  error instanceof GmailApiError ? error.status : error.response.status;

const describeGmailStatus = (status: number | undefined): string | null => {
  if (status === undefined) return null;
  return status >= SERVER_ERROR_FROM ? GMAIL_SERVER_MESSAGE : (GMAIL_MESSAGES_BY_STATUS[status] ?? null);
};

export const messageOf = (error: unknown, fallback: string): string => {
  if (error instanceof UserFacingError) return error.message;
  if (error instanceof AiError) return describeAiError(error, fallback);
  if (isNetworkError(error)) return NETWORK_MESSAGE;
  if (isTimeoutError(error)) return TIMEOUT_MESSAGE;
  if (isGmailFailure(error)) return describeGmailStatus(statusOf(error)) ?? fallback;
  return error instanceof Error && error.message ? error.message : fallback;
};

export const toastError = (error: unknown, fallback: string, options?: ExternalToast): void => {
  toast.error(messageOf(error, fallback), options);
};
