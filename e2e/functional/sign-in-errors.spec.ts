import type { Page } from '@playwright/test';
import { expect, test, toast } from '../fixtures';
import { installGoogleIdentity, type IdentityBehavior } from '../google-identity';
import { LIVE_PATH } from '../layout/helpers';

const TOKEN = 'never-stored-token';
const AUTH_LOG = /\[auth\]/;
const ACCESS_KEY = 'gmail_access_token';
const SETUP_READY = { googleClientId: true, groqApiKey: true };

const attemptSignIn = async (page: Page, behavior: IdentityBehavior): Promise<void> => {
  await installGoogleIdentity(page, behavior);
  await page.route('**/api/setup', (route) => route.fulfill({ json: SETUP_READY }));
  await page.goto(LIVE_PATH);
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
};

test.describe('sign in errors from Google', () => {
  for (const [title, behavior, heading] of [
    ['closing the Google window', { token: TOKEN, popupFailure: 'popup_closed' }, 'Sign in was cancelled'],
    ['a blocked pop-up', { token: TOKEN, popupFailure: 'popup_failed_to_open' }, 'Your browser blocked the Google window'],
    ['declining access', { token: TOKEN, error: 'access_denied' }, 'Sign in was cancelled'],
    ['unticking the Gmail permission', { token: TOKEN, scopeGranted: false }, 'MailFlowAI needs access to your mail'],
    ['a client that Google rejects', { token: TOKEN, error: 'invalid_client' }, 'This copy is not set up right'],
    ['an origin that is not authorized', { token: TOKEN, error: 'origin_mismatch' }, 'This copy is not set up right'],
  ] as const) {
    test(`${title} shows a plain message and stays signed out`, async ({ page, consoleGuard }) => {
      consoleGuard.allow(AUTH_LOG);
      await attemptSignIn(page, behavior);
      await expect(toast(page, heading)).toBeVisible();
      await expect(page.getByRole('heading', { level: 1, name: 'Sign in to your inbox' })).toBeVisible();
      expect(await page.evaluate((key) => sessionStorage.getItem(key), ACCESS_KEY)).toBeNull();
    });
  }

  test('an error code nobody mapped shows the generic message and never the raw code', async ({ page, consoleGuard }) => {
    consoleGuard.allow(AUTH_LOG);
    await attemptSignIn(page, { token: TOKEN, error: 'raw-provider-detail-12345' });
    await expect(toast(page, 'Could not sign you in')).toBeVisible();
    await expect(page.getByText('raw-provider-detail-12345')).toHaveCount(0);
  });

  test('Try the demo stays available after a failed sign in', async ({ page, consoleGuard }) => {
    consoleGuard.allow(AUTH_LOG);
    await attemptSignIn(page, { token: TOKEN, popupFailure: 'popup_closed' });
    await expect(page.getByRole('link', { name: 'Try the demo' })).toHaveAttribute('href', '/app?demo=1');
  });
});
