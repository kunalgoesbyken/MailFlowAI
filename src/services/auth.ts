import { DEMO_TOKEN, isDemoMode } from '@/features/demo/is-demo';
import { clearReauthRequired, isReauthRequired, markReauthRequired } from '@/features/auth/reauth-store';
import { UserFacingError } from '@/lib/errors';
import { MINUTE_MS, SECOND_MS } from '@/lib/time';
import { getTimestamp, getToken, setTimestamp, storeToken } from '@/lib/token-storage';
import { recordedActiveAccount } from './active-account';
import { requestAccessToken } from './gmail/oauth';

const ACCESS_TOKEN_LIFETIME_MS = 55 * MINUTE_MS;
const SILENT_RENEWAL_TIMEOUT_MS = 10 * SECOND_MS;
const EXPIRED_TIMESTAMP = 0;
const SESSION_EXPIRED_MESSAGE = 'Your Google session expired. Use Continue to reconnect.';

export class SessionExpiredError extends UserFacingError {
  name = 'SessionExpiredError';

  constructor() {
    super(SESSION_EXPIRED_MESSAGE);
  }
}

export const isTokenFresh = (issuedAt: number | null): boolean =>
  issuedAt !== null && Number.isFinite(issuedAt) && Date.now() - issuedAt <= ACCESS_TOKEN_LIFETIME_MS;

const getStoredAccessToken = (): string | null => (isDemoMode() ? DEMO_TOKEN : getToken('access'));

const isTokenExpired = (): boolean => !isDemoMode() && !isTokenFresh(getTimestamp());

export const hasStoredSession = (): boolean => isDemoMode() || Boolean(getToken('access'));

export const acceptAccessToken = (token: string): string => {
  storeToken('access', token);
  setTimestamp(Date.now());
  clearReauthRequired();
  return token;
};

const renewSilently = async (): Promise<string> => {
  try {
    return acceptAccessToken(
      await requestAccessToken({
        prompt: '',
        loginHint: recordedActiveAccount()?.address,
        timeoutMs: SILENT_RENEWAL_TIMEOUT_MS,
      })
    );
  } catch {
    if (navigator.onLine) markReauthRequired();
    throw new SessionExpiredError();
  }
};

let renewalInFlight: Promise<string> | null = null;

export const getValidAccessToken = async (): Promise<string> => {
  const stored = getStoredAccessToken();
  if (stored && !isTokenExpired()) return stored;
  if (isReauthRequired()) throw new SessionExpiredError();

  renewalInFlight ??= renewSilently().finally(() => {
    renewalInFlight = null;
  });
  return renewalInFlight;
};

export const replaceRejectedToken = (rejected: string): Promise<string> => {
  if (getToken('access') === rejected) setTimestamp(EXPIRED_TIMESTAMP);
  return getValidAccessToken();
};

export const hasFreshAccessToken = (): boolean => !!getStoredAccessToken() && !isTokenExpired();
