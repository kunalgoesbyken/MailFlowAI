import { z } from 'zod';
import { OAUTH_SCOPE } from './types';

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ROUTE = '/api/auth/token';
const DEFAULT_PROMPT = 'consent';
const INVALID_GRANT = 'invalid_grant';

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  expires_in: z.number(),
});

const tokenErrorSchema = z.object({ error: z.string() });

export type TokenResponse = z.infer<typeof tokenResponseSchema>;

class OAuthTokenError extends Error {
  constructor(
    message: string,
    readonly code: string | null
  ) {
    super(message);
    this.name = 'OAuthTokenError';
  }
}

export const tokenErrorCode = (error: unknown): string | null => (error instanceof OAuthTokenError ? error.code : null);

export const isRevokedGrant = (error: unknown): boolean => tokenErrorCode(error) === INVALID_GRANT;

const errorCode = (detail: string): string | null => {
  try {
    const parsed = tokenErrorSchema.safeParse(JSON.parse(detail));
    return parsed.success ? parsed.data.error : null;
  } catch {
    return null;
  }
};

const tokenError = async (response: Response, failure: string): Promise<OAuthTokenError> => {
  const code = errorCode(await response.text().catch(() => ''));
  return new OAuthTokenError(`${failure} (${code ?? response.status})`, code);
};

export const getAuthUrl = (clientId: string, redirectUri: string, state: string, prompt = DEFAULT_PROMPT): string => {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: OAUTH_SCOPE,
    access_type: 'offline',
    prompt,
    state,
  });
  return `${AUTH_ENDPOINT}?${params.toString()}`;
};

const requestTokens = async (body: Record<string, string>, failure: string): Promise<TokenResponse> => {
  const response = await fetch(TOKEN_ROUTE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) throw await tokenError(response, failure);

  const parsed = tokenResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new OAuthTokenError(`${failure}: unexpected token response`, null);
  return parsed.data;
};

export const exchangeCodeForToken = (code: string, redirectUri: string): Promise<TokenResponse> =>
  requestTokens({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }, 'Token exchange failed');

export const refreshToken = (token: string): Promise<TokenResponse> =>
  requestTokens({ grant_type: 'refresh_token', refresh_token: token }, 'Token refresh failed');
