import type { Page } from '@playwright/test';
import { emailRows, expect, goTo, test } from '../fixtures';
import { identityRequests, installGoogleIdentity, setIdentityBehavior } from '../google-identity';
import { LIVE_PATH, routeGmail, type MockMailbox } from '../layout/helpers';

const ACCOUNT = 'sign-in-tester@mailflow.test';
const TOKEN = 'gis-token-one';
const RENEWED_TOKEN = 'gis-token-two';
const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.modify';
const ACTIVE_ACCOUNT_KEY = 'mailflow_active_account';
const ACCESS_KEY = 'gmail_access_token';
const REFRESH_KEY = 'gmail_refresh_token';
const TIMESTAMP_KEY = 'gmail_token_timestamp';
const STALE_AFTER_MS = 2 * 60 * 60 * 1000;
const APP_HOST = 'localhost';
const SETUP_READY = { googleClientId: true, groqApiKey: true };

const MAILBOX: MockMailbox = {
  account: ACCOUNT,
  messages: [{ id: 'm1', from: 'Casey <casey@mailflow.test>', subject: 'Lunch on Friday', body: 'Are you free?' }],
};

const prepare = async (page: Page, behavior: Parameters<typeof installGoogleIdentity>[1]): Promise<void> => {
  await installGoogleIdentity(page, behavior);
  await routeGmail(page, MAILBOX);
  await page.route('**/api/setup', (route) => route.fulfill({ json: SETUP_READY }));
};

const seedExpiredSession = async (page: Page): Promise<void> => {
  await page.addInitScript(
    ({ token, account, staleAfter, keys }) => {
      sessionStorage.setItem(keys.access, token);
      sessionStorage.setItem(keys.timestamp, String(Date.now() - staleAfter));
      sessionStorage.setItem(keys.active, `gmail:${account}`);
    },
    { token: TOKEN, account: ACCOUNT, staleAfter: STALE_AFTER_MS, keys: { access: ACCESS_KEY, timestamp: TIMESTAMP_KEY, active: ACTIVE_ACCOUNT_KEY } }
  );
};

const storedToken = (page: Page): Promise<string | null> => page.evaluate((key) => sessionStorage.getItem(key), ACCESS_KEY);

test.describe('sign in with the Google token flow', () => {
  test('the Sign in button asks Google for a gmail.modify token in the browser and opens the inbox', async ({ page }) => {
    const ourRequests: { url: string; headers: Record<string, string> }[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).hostname === APP_HOST) ourRequests.push({ url: request.url(), headers: request.headers() });
    });
    await prepare(page, { token: TOKEN });
    await page.goto(LIVE_PATH);
    await page.getByRole('button', { name: 'Sign in with Google' }).click();
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });

    const [request] = await identityRequests(page);
    expect(request.scope).toBe(GMAIL_SCOPE);
    expect(request.prompt).toBe('select_account');
    expect(await storedToken(page)).toBe(TOKEN);
    expect(await page.evaluate((key) => sessionStorage.getItem(key), REFRESH_KEY)).toBeNull();
    expect(ourRequests.filter(({ url }) => url.includes('/api/auth'))).toEqual([]);
    expect(ourRequests.filter(({ headers }) => headers.authorization !== undefined)).toEqual([]);
  });

  test('the sign in screen links the privacy policy and the terms', async ({ page }) => {
    await prepare(page, { token: TOKEN });
    await page.goto(LIVE_PATH);
    await expect(page.getByRole('link', { name: 'privacy policy' })).toHaveAttribute('href', '/privacy');
    await expect(page.getByRole('link', { name: 'terms' })).toHaveAttribute('href', '/terms');
  });
});

test.describe('renewing the token without a refresh token', () => {
  test('an expired token is renewed quietly with the account as hint', async ({ page }) => {
    await seedExpiredSession(page);
    await prepare(page, { token: RENEWED_TOKEN });
    await page.goto(LIVE_PATH);
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });

    const [request] = await identityRequests(page);
    expect(request.prompt).toBe('');
    expect(request.login_hint).toBe(ACCOUNT);
    expect(await storedToken(page)).toBe(RENEWED_TOKEN);
  });

  test('a blocked quiet renewal on load shows Continue, and one click opens the inbox', async ({ page }) => {
    await seedExpiredSession(page);
    await prepare(page, { token: RENEWED_TOKEN, popupFailure: 'popup_failed_to_open' });
    await page.goto(LIVE_PATH);
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeVisible();

    await setIdentityBehavior(page, { popupFailure: '' });
    await page.getByRole('button', { name: `Continue as ${ACCOUNT}` }).click();
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });
    expect(await storedToken(page)).toBe(RENEWED_TOKEN);
  });

  test('a blocked renewal while the inbox is open shows the Continue banner until it works', async ({ page }) => {
    await prepare(page, { token: TOKEN });
    await page.goto(LIVE_PATH);
    await page.getByRole('button', { name: 'Sign in with Google' }).click();
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });

    await setIdentityBehavior(page, { token: RENEWED_TOKEN, popupFailure: 'popup_failed_to_open' });
    await page.evaluate(({ key, staleAfter }) => sessionStorage.setItem(key, String(Date.now() - staleAfter)), { key: TIMESTAMP_KEY, staleAfter: STALE_AFTER_MS });
    await goTo(page, 'sent');
    const banner = page.getByRole('status').filter({ hasText: 'Google needs a quick confirmation' });
    await expect(banner).toBeVisible();

    await setIdentityBehavior(page, { popupFailure: '' });
    await banner.getByRole('button', { name: 'Continue' }).click();
    await expect(banner).toBeHidden();
    expect(await storedToken(page)).toBe(RENEWED_TOKEN);
  });
});
