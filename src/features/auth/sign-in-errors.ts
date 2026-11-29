export type SignInIssue = { title: string; message: string };

const DECLINED: SignInIssue = {
  title: 'Sign in was cancelled',
  message: 'Google did not let this account through. If you pressed cancel, just try again. On a copy that is still in testing, the owner has to add your address as a test user first.',
};
const WINDOW_CLOSED: SignInIssue = {
  title: 'Sign in was cancelled',
  message: 'The Google window was closed before sign in finished. Try again when you are ready.',
};
const WINDOW_BLOCKED: SignInIssue = {
  title: 'Your browser blocked the Google window',
  message: 'Allow pop-ups for this site, then try again.',
};
const PERMISSION_MISSING: SignInIssue = {
  title: 'MailFlowAI needs access to your mail',
  message: 'Sign in again and leave the Gmail permission ticked. Without it nothing in your mailbox can be shown.',
};
const SCRIPT_BLOCKED: SignInIssue = {
  title: 'Could not load Google sign in',
  message: 'Check your connection, and that an ad blocker is not blocking accounts.google.com, then try again.',
};
const NOT_SET_UP: SignInIssue = {
  title: 'This copy is not set up right',
  message: 'The Google client ID does not match your Google Cloud project. The person who runs it needs to check it and the authorized JavaScript origins. You can look around the demo meanwhile.',
};
const ORGANIZATION: SignInIssue = {
  title: 'This account cannot sign in here',
  message: 'This copy only accepts accounts from one organization, or your admin has blocked it. Try another Google account.',
};
const GOOGLE_DOWN: SignInIssue = {
  title: 'Google is having trouble',
  message: 'Google could not finish the sign in. Wait a moment and try again.',
};

export const GENERIC_SIGN_IN_ISSUE: SignInIssue = {
  title: 'Could not sign you in',
  message: 'Something went wrong while signing in. Try again.',
};

const ISSUES_BY_CODE: Record<string, SignInIssue> = {
  access_denied: DECLINED,
  popup_closed: WINDOW_CLOSED,
  popup_failed_to_open: WINDOW_BLOCKED,
  scope_not_granted: PERMISSION_MISSING,
  gis_unavailable: SCRIPT_BLOCKED,
  invalid_client: NOT_SET_UP,
  unauthorized_client: NOT_SET_UP,
  origin_mismatch: NOT_SET_UP,
  oauth_not_configured: NOT_SET_UP,
  org_internal: ORGANIZATION,
  admin_policy_enforced: ORGANIZATION,
  server_error: GOOGLE_DOWN,
  temporarily_unavailable: GOOGLE_DOWN,
};

export const describeSignInError = (code: string | null): SignInIssue =>
  code !== null && Object.keys(ISSUES_BY_CODE).includes(code) ? ISSUES_BY_CODE[code] : GENERIC_SIGN_IN_ISSUE;
