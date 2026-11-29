import { createHash } from 'node:crypto';
import { HttpError } from '@/lib/errors';
import { MINUTE_MS, SECOND_MS } from '@/lib/time';
import { readBearerToken } from './bearer';
import type { IdentityVerifier, VerifiedIdentity } from './types';

const TOKEN_INFO_URL = 'https://oauth2.googleapis.com/tokeninfo';
const GMAIL_PROFILE_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/profile';
const GOOGLE_TIMEOUT_MS = 5000;
const TOKEN_CACHE_TTL_MS = 5 * MINUTE_MS;
const MAX_TOKEN_CACHE = 1000;

type Verified = { subject: string; ttlMs: number };

const tokenCache = new Map<string, { subject: string; expiresAt: number }>();

const googleFetch = async (url: string, init: RequestInit): Promise<Response> => {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS) });
  if (response.status >= 500 || response.status === 429) {
    throw new HttpError(503, 'Unable to verify credentials');
  }
  return response;
};

const invalidToken = (): HttpError =>
  new HttpError(401, 'Invalid or expired access token', { 'WWW-Authenticate': 'Bearer' });

const verifyWithGoogle = async (token: string, clientId: string): Promise<Verified> => {
  try {
    const info = await googleFetch(TOKEN_INFO_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ access_token: token }),
    });
    if (!info.ok) throw invalidToken();

    const claims: { aud?: unknown; expires_in?: unknown } = await info.json();
    const secondsLeft = Number(claims.expires_in);
    if (claims.aud !== clientId || !(secondsLeft > 0)) throw invalidToken();

    const profile = await googleFetch(GMAIL_PROFILE_URL, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!profile.ok) throw invalidToken();

    const { emailAddress }: { emailAddress?: unknown } = await profile.json();
    if (typeof emailAddress !== 'string' || !emailAddress) throw invalidToken();

    return {
      subject: `user:${emailAddress.toLowerCase()}`,
      ttlMs: Math.min(TOKEN_CACHE_TTL_MS, secondsLeft * SECOND_MS),
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, 'Unable to verify credentials');
  }
};

const cacheSubject = (key: string, subject: string, expiresAt: number): void => {
  tokenCache.delete(key);
  tokenCache.set(key, { subject, expiresAt });
  for (const oldest of tokenCache.keys()) {
    if (tokenCache.size <= MAX_TOKEN_CACHE) break;
    tokenCache.delete(oldest);
  }
};

export const verifyGoogleIdentity: IdentityVerifier = async (req): Promise<VerifiedIdentity> => {
  const clientId = process.env.NEXT_PUBLIC_GMAIL_CLIENT_ID;
  if (!clientId) throw new HttpError(500, 'Authentication is not configured');

  const accessToken = readBearerToken(req);
  const key = createHash('sha256').update(accessToken).digest('hex');
  const now = Date.now();
  const cached = tokenCache.get(key);
  if (cached && cached.expiresAt > now) return { subject: cached.subject, accessToken };

  const { subject, ttlMs } = await verifyWithGoogle(accessToken, clientId);
  cacheSubject(key, subject, now + ttlMs);
  return { subject, accessToken };
};
