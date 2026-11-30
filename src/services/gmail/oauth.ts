import { OAUTH_SCOPE } from './types';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export const TOKEN_ERROR = {
  scriptUnavailable: 'gis_unavailable',
  notConfigured: 'oauth_not_configured',
  scopeDeclined: 'scope_not_granted',
  timedOut: 'timed_out',
  accessDenied: 'access_denied',
} as const;

export type TokenPrompt = '' | 'select_account';

export type TokenRequest = { prompt: TokenPrompt; loginHint?: string; timeoutMs?: number };

class OAuthTokenError extends Error {
  name = 'OAuthTokenError';

  constructor(readonly code: string) {
    super(`Google token request failed (${code})`);
  }
}

export const tokenErrorCode = (error: unknown): string | null => (error instanceof OAuthTokenError ? error.code : null);

export const getClientId = (): string => process.env.NEXT_PUBLIC_GMAIL_CLIENT_ID || '';

export const isOAuthConfigured = (): boolean => getClientId() !== '';

let scriptLoad: Promise<GoogleOAuth2> | null = null;

const loadedOAuth2 = (): GoogleOAuth2 | undefined => window.google?.accounts?.oauth2;

const injectScript = (): Promise<GoogleOAuth2> =>
  new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const oauth2 = loadedOAuth2();
      if (oauth2) resolve(oauth2);
      else reject(new OAuthTokenError(TOKEN_ERROR.scriptUnavailable));
    };
    script.onerror = () => reject(new OAuthTokenError(TOKEN_ERROR.scriptUnavailable));
    document.head.append(script);
  });

export const loadGoogleIdentity = (): Promise<GoogleOAuth2> => {
  const ready = loadedOAuth2();
  if (ready) return Promise.resolve(ready);
  scriptLoad ??= injectScript().catch((error: unknown) => {
    scriptLoad = null;
    throw error;
  });
  return scriptLoad;
};

export const requestAccessToken = async ({ prompt, loginHint, timeoutMs }: TokenRequest): Promise<string> => {
  if (!isOAuthConfigured()) throw new OAuthTokenError(TOKEN_ERROR.notConfigured);
  const oauth2 = await loadGoogleIdentity();

  return new Promise<string>((resolve, reject) => {
    const fail = (code: string): void => reject(new OAuthTokenError(code));
    const timer = timeoutMs === undefined ? undefined : setTimeout(() => fail(TOKEN_ERROR.timedOut), timeoutMs);
    const settle = (): void => clearTimeout(timer);

    oauth2
      .initTokenClient({
        client_id: getClientId(),
        scope: OAUTH_SCOPE,
        prompt,
        login_hint: loginHint,
        callback: (response) => {
          settle();
          if (response.error) return fail(response.error);
          if (!response.access_token) return fail(TOKEN_ERROR.accessDenied);
          if (!oauth2.hasGrantedAllScopes(response, OAUTH_SCOPE)) return fail(TOKEN_ERROR.scopeDeclined);
          resolve(response.access_token);
        },
        error_callback: (error) => {
          settle();
          fail(error.type);
        },
      })
      .requestAccessToken();
  });
};
