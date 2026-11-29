import { initiateOAuth, getOAuthConfig } from '@/services/auth';
import { createAuthError, logError } from '@/lib/errors';

const NOT_CONFIGURED = 'OAuth is not configured. Please check your environment variables.';
const LOGIN_FAILED = 'Failed to initiate login. Please try again.';

const reportFailure = (userMessage: string, alertMessage: string, error?: unknown): void => {
  logError(createAuthError({ userMessage, originalError: error instanceof Error ? error : undefined }));
  alert(alertMessage);
};

export const loginWithGoogle = (): void => {
  if (!getOAuthConfig().clientId) {
    reportFailure('OAuth is not configured. Missing NEXT_PUBLIC_GMAIL_CLIENT_ID.', NOT_CONFIGURED);
    return;
  }
  try {
    initiateOAuth();
  } catch (error) {
    reportFailure(LOGIN_FAILED, LOGIN_FAILED, error);
  }
};
