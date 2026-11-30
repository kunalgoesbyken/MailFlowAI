import type { Page } from '@playwright/test';

export type IdentityBehavior = {
  token: string;
  error?: string;
  popupFailure?: string;
  scopeGranted?: boolean;
};

export type TokenRequest = { prompt?: string; login_hint?: string; scope: string; client_id: string };

type IdentityWindow = {
  __identity: { behavior: IdentityBehavior; requests: TokenRequest[] };
};

export const installGoogleIdentity = async (page: Page, behavior: IdentityBehavior): Promise<void> => {
  await page.addInitScript((initial) => {
    const state = { behavior: initial, requests: [] as TokenRequest[] };
    Object.assign(window, { __identity: state });
    Object.assign(window, {
      google: {
        accounts: {
          oauth2: {
            initTokenClient: (config: {
              client_id: string;
              scope: string;
              prompt?: string;
              login_hint?: string;
              callback: (response: Record<string, unknown>) => void;
              error_callback: (error: { type: string }) => void;
            }) => ({
              requestAccessToken: () => {
                state.requests.push({ prompt: config.prompt, login_hint: config.login_hint, scope: config.scope, client_id: config.client_id });
                setTimeout(() => {
                  const { token, error, popupFailure } = state.behavior;
                  if (popupFailure) config.error_callback({ type: popupFailure });
                  else if (error) config.callback({ error });
                  else config.callback({ access_token: token, expires_in: 3599, scope: config.scope });
                }, 0);
              },
            }),
            hasGrantedAllScopes: () => state.behavior.scopeGranted !== false,
          },
        },
      },
    });
  }, behavior);
};

export const setIdentityBehavior = (page: Page, behavior: Partial<IdentityBehavior>): Promise<void> =>
  page.evaluate((patch) => {
    const state = (window as unknown as IdentityWindow).__identity;
    state.behavior = { ...state.behavior, ...patch };
  }, behavior);

export const identityRequests = (page: Page): Promise<TokenRequest[]> =>
  page.evaluate(() => (window as unknown as IdentityWindow).__identity.requests);
