import { getOAuthConfig, initiateOAuth } from '@/services/auth';
import { createAuthError, logError } from '@/lib/errors';

const NOT_CONFIGURED = 'OAuth is not configured. Please check your environment variables.';
const LOGIN_FAILED = 'Failed to initiate login. Please try again.';

export const signIn = (): void => {
  if (!getOAuthConfig().clientId) {
    logError(createAuthError({ userMessage: 'OAuth is not configured. Missing NEXT_PUBLIC_GMAIL_CLIENT_ID.' }));
    alert(NOT_CONFIGURED);
    return;
  }

  try {
    initiateOAuth();
  } catch (error) {
    logError(createAuthError({ userMessage: LOGIN_FAILED, originalError: error instanceof Error ? error : undefined }));
    alert(LOGIN_FAILED);
  }
};
