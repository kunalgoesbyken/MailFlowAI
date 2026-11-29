import { DEMO_TOKEN, isDemoMode, leaveDemo } from '@/features/demo/is-demo';
import { clearAllTokens, getTimestamp, getToken, setTimestamp, storeToken } from '@/lib/token-storage';
import { getAuthUrl, isRevokedGrant, refreshToken } from './gmail/oauth';

export const ACCESS_TOKEN_LIFETIME_MS = 55 * 60 * 1000;
const OAUTH_STATE_BYTES = 16;

export type OAuthConfig = {
  clientId: string;
  redirectUri: string;
};

export const getOAuthConfig = (): OAuthConfig => ({
  clientId: process.env.NEXT_PUBLIC_GMAIL_CLIENT_ID || '',
  redirectUri: process.env.NEXT_PUBLIC_GMAIL_REDIRECT_URI || `${window.location.origin}/auth/callback`,
});

const generateState = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(OAUTH_STATE_BYTES));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
};

const OAUTH_STATE_KEY = 'oauth_state';
const OAUTH_TIMESTAMP_KEY = 'oauth_timestamp';
export const OAUTH_STATE_MAX_AGE_MS = 10 * 60 * 1000;

export type OAuthStateCheck = 'valid' | 'missing' | 'expired' | 'mismatch';

const storeOAuthState = (state: string): void => {
  sessionStorage.setItem(OAUTH_STATE_KEY, state);
  sessionStorage.setItem(OAUTH_TIMESTAMP_KEY, Date.now().toString());
};

export const consumeOAuthState = (returned: string | null, now = Date.now()): OAuthStateCheck => {
  const stored = sessionStorage.getItem(OAUTH_STATE_KEY);
  const storedAt = Number(sessionStorage.getItem(OAUTH_TIMESTAMP_KEY));
  sessionStorage.removeItem(OAUTH_STATE_KEY);
  sessionStorage.removeItem(OAUTH_TIMESTAMP_KEY);
  if (!stored || !storedAt) return 'missing';
  if (now - storedAt > OAUTH_STATE_MAX_AGE_MS) return 'expired';
  return returned === stored ? 'valid' : 'mismatch';
};

const getStoredAccessToken = (): string | null => (isDemoMode() ? DEMO_TOKEN : getToken('access'));

const isTokenExpired = (): boolean => {
  if (isDemoMode()) return false;
  const issuedAt = getTimestamp();
  return issuedAt === null || !Number.isFinite(issuedAt) || Date.now() - issuedAt > ACCESS_TOKEN_LIFETIME_MS;
};

export const hasStoredSession = (): boolean => isDemoMode() || Boolean(getToken('access') || getToken('refresh'));

export const initiateOAuth = (prompt?: string): void => {
  const { clientId, redirectUri } = getOAuthConfig();
  const state = generateState();
  storeOAuthState(state);
  leaveDemo();
  window.location.href = getAuthUrl(clientId, redirectUri, state, prompt);
};

const refreshAccessToken = async (): Promise<string> => {
  const stored = getToken('refresh');
  if (!stored) throw new Error('No refresh token available');

  const tokens = await refreshToken(stored).catch((error: unknown) => {
    if (isRevokedGrant(error)) clearAllTokens();
    throw error;
  });
  storeToken('access', tokens.access_token);
  setTimestamp(Date.now());
  if (tokens.refresh_token) storeToken('refresh', tokens.refresh_token);
  return tokens.access_token;
};

let refreshInFlight: Promise<string> | null = null;

export const getValidAccessToken = async (): Promise<string> => {
  const stored = getStoredAccessToken();
  if (stored && !isTokenExpired()) return stored;

  refreshInFlight ??= refreshAccessToken().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
};

export const hasFreshAccessToken = (): boolean => !!getStoredAccessToken() && !isTokenExpired();
