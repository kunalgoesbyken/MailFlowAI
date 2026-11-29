import { z } from 'zod';
import { OAUTH_SCOPE } from './types';

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ROUTE = '/api/auth/token';
const DEFAULT_PROMPT = 'consent';

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  expires_in: z.number(),
});

export type TokenResponse = z.infer<typeof tokenResponseSchema>;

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

  if (!response.ok) throw new Error(`${failure}: ${await response.text()}`);

  const parsed = tokenResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new Error(`${failure}: unexpected token response`);
  return parsed.data;
};

export const exchangeCodeForToken = (code: string, redirectUri: string): Promise<TokenResponse> =>
  requestTokens({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }, 'Token exchange failed');

export const refreshToken = (token: string): Promise<TokenResponse> =>
  requestTokens({ grant_type: 'refresh_token', refresh_token: token }, 'Token refresh failed');
