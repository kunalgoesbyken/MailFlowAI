export type SignInIssue = { title: string; message: string };

export type DescribedSignInError = SignInIssue & { reference: string | null };

const DECLINED: SignInIssue = {
  title: 'Sign in was cancelled',
  message: 'Google did not let this account through. If you pressed cancel, just try again. On a copy that is still in testing, the owner has to add your address as a test user first.',
};
const EXPIRED: SignInIssue = {
  title: 'That sign in expired',
  message: 'Google would not accept the sign in. The link may be old or already used. Try again to get a fresh one.',
};
const UNFINISHED: SignInIssue = {
  title: 'Sign in did not finish',
  message: 'Something got lost on the way back from Google. Try again.',
};
const NOT_SET_UP: SignInIssue = {
  title: 'This copy is not set up right',
  message: 'The Google settings on this server do not match your Google Cloud project. The person who runs it needs to check them. You can look around the demo meanwhile.',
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
  invalid_grant: EXPIRED,
  invalid_state: UNFINISHED,
  expired_state: UNFINISHED,
  state_mismatch: UNFINISHED,
  missing_code: UNFINISHED,
  invalid_client: NOT_SET_UP,
  unauthorized_client: NOT_SET_UP,
  redirect_uri_mismatch: NOT_SET_UP,
  oauth_not_configured: NOT_SET_UP,
  org_internal: ORGANIZATION,
  admin_policy_enforced: ORGANIZATION,
  server_error: GOOGLE_DOWN,
  temporarily_unavailable: GOOGLE_DOWN,
};

export const describeSignInError = (code: string | null): DescribedSignInError => {
  const issue = code ? ISSUES_BY_CODE[code] : undefined;
  return issue ? { ...issue, reference: code } : { ...GENERIC_SIGN_IN_ISSUE, reference: null };
};
