import { GmailService } from './gmail';
import { DEMO_TOKEN, isDemoMode, leaveDemo } from '@/features/demo/is-demo';
import {
  storeToken,
  getToken,
  getTimestamp,
  setTimestamp,
} from '@/lib/token-storage';

/**
 * OAuth configuration
 * These should be set in environment variables
 */
export interface OAuthConfig {
  clientId: string;
  redirectUri: string;
}

/**
 * Get OAuth config from environment or defaults
 */
export function getOAuthConfig(): OAuthConfig {
  return {
    clientId: process.env.NEXT_PUBLIC_GMAIL_CLIENT_ID || '',
    redirectUri: process.env.NEXT_PUBLIC_GMAIL_REDIRECT_URI ||
      `${window.location.origin}/auth/callback`,
  };
}

/**
 * Generate random state for OAuth flow
 * Uses cryptographically secure random values for CSRF protection
 */
export function generateState(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Store OAuth state
 */
const OAUTH_STATE_KEY = 'oauth_state';
const OAUTH_TIMESTAMP_KEY = 'oauth_timestamp';
export const OAUTH_STATE_MAX_AGE_MS = 10 * 60 * 1000;

export function storeOAuthState(state: string): void {
  sessionStorage.setItem(OAUTH_STATE_KEY, state);
  sessionStorage.setItem(OAUTH_TIMESTAMP_KEY, Date.now().toString());
}

export type OAuthStateCheck = 'valid' | 'missing' | 'expired' | 'mismatch';

export function consumeOAuthState(returned: string | null, now = Date.now()): OAuthStateCheck {
  const stored = sessionStorage.getItem(OAUTH_STATE_KEY);
  const storedAt = Number(sessionStorage.getItem(OAUTH_TIMESTAMP_KEY));
  sessionStorage.removeItem(OAUTH_STATE_KEY);
  sessionStorage.removeItem(OAUTH_TIMESTAMP_KEY);
  if (!stored || !storedAt) return 'missing';
  if (now - storedAt > OAUTH_STATE_MAX_AGE_MS) return 'expired';
  return returned === stored ? 'valid' : 'mismatch';
}

/**
 * Get stored access token
 * Refresh token is preferred if more recent than access token
 */
export function getStoredAccessToken(): string | null {
  if (isDemoMode()) return DEMO_TOKEN;
  // Logic simplified as token-storage only tracks one timestamp
  const token = getToken('access');
  return token || null;
}

/**
 * Set a fresh timestamp for the access token (marks it as valid)
 */
export function setTokenTimestamp(): void {
  if (isDemoMode()) return;
  const timestamp = Date.now();
  setTimestamp(timestamp);
}

/**
 * Check if token is expired (tokens expire in 1 hour)
 */
export function isTokenExpired(): boolean {
  if (isDemoMode()) return false;
  const timestamp = getTimestamp();

  // If no timestamp stored, token is expired
  if (!timestamp) {
    return true;
  }

  // Token is expired if older than 55 minutes (1 hour)
  const age = Date.now() - Number(timestamp);
  return age > 55 * 60 * 1000;
}

/**
 * Initiate OAuth flow
 */
export function initiateOAuth(prompt?: string): void {
  const config = getOAuthConfig();
  const state = generateState();
  storeOAuthState(state);
  leaveDemo();

  const authUrl = GmailService.getAuthUrl(
    config.clientId,
    config.redirectUri,
    state,
    prompt
  );

  window.location.href = authUrl;
}

/**
 * Refresh access token
 */
export async function refreshAccessToken(): Promise<string> {
  if (isDemoMode()) return DEMO_TOKEN;
  const refreshToken = getToken('refresh');

  if (!refreshToken) {
    throw new Error('No refresh token available');
  }

  const tokens = await GmailService.refreshToken(refreshToken);

  storeToken('access', tokens.access_token);
  // Gmail API replaces refresh token sometimes, but if not we keep the old one.
  // Assuming tokens object might have refresh_token
  if (tokens.refresh_token) {
    storeToken('refresh', tokens.refresh_token);
  }
  return tokens.access_token;
}

/**
 * Get valid access token (refreshing if necessary)
 */
export async function getValidAccessToken(): Promise<string> {
  const storedToken = getStoredAccessToken();

  if (!storedToken || isTokenExpired()) {
    return refreshAccessToken();
  }

  return storedToken;
}

/**
 * Check if user is authenticated
 * Returns true if user has a valid, non-expired access token
 */
export function isAuthenticated(): boolean {
  return !!getStoredAccessToken() && !isTokenExpired();
}


