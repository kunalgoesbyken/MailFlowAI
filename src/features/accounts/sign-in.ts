import { toast } from 'sonner';
import { isDemoMode, leaveDemo } from '@/features/demo/is-demo';
import { describeSignInError } from '@/features/auth/sign-in-errors';
import { requestAccessToken, tokenErrorCode } from '@/services/gmail/oauth';
import { createAuthError, logError } from '@/lib/errors';
import { completeSignIn, reloadMailbox } from './vault';

const reportFailure = (error: unknown): void => {
  const issue = describeSignInError(tokenErrorCode(error));
  logError(createAuthError({ userMessage: issue.title, originalError: error }));
  toast.error(issue.title, { description: issue.message });
};

export const signIn = async (): Promise<void> => {
  const fromDemo = isDemoMode();
  try {
    const token = await requestAccessToken({ prompt: 'select_account' });
    leaveDemo();
    await completeSignIn('gmail', token);
    if (fromDemo) reloadMailbox();
  } catch (error) {
    reportFailure(error);
  }
};
