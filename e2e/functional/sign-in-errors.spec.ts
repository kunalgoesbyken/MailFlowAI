import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';

const CALLBACK = '/auth/callback';
const GOOGLE_AUTH = 'https://accounts.google.com/**';
const RAW_DETAIL = 'raw-provider-detail-12345';
const SETUP_GUIDE = /docs\/self-hosting\.md$/;
const STATE = 'e2e-state';
const EXCHANGE_FAILED_LOG = /Failed to exchange authorization code/;

const seedOAuthState = (page: Page) =>
  page.addInitScript((state) => {
    sessionStorage.setItem('oauth_state', state);
    sessionStorage.setItem('oauth_timestamp', String(Date.now()));
  }, STATE);

const expectRecoveryOptions = async (page: Page) => {
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Try the demo' })).toHaveAttribute('href', '/app?demo=1');
  await expect(page.getByRole('link', { name: 'Run your own copy' })).toHaveAttribute('href', SETUP_GUIDE);
};

test.describe('sign in errors from Google', () => {
  test('a cancelled sign in shows a friendly screen and never the raw description', async ({ page }) => {
    await page.goto(`${CALLBACK}?error=access_denied&error_description=${RAW_DETAIL}`);
    await expect(page.getByRole('alert').getByRole('heading', { level: 1, name: 'Sign in was cancelled' })).toBeVisible();
    await expectRecoveryOptions(page);
    await expect(page.getByText(RAW_DETAIL)).toHaveCount(0);
    await expect(page.getByText('Reference: access_denied')).toBeVisible();
  });

  test('an unknown error code falls back to a generic message and shows no reference', async ({ page }) => {
    await page.goto(`${CALLBACK}?error=${RAW_DETAIL}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Could not sign you in' })).toBeVisible();
    await expect(page.getByText(RAW_DETAIL)).toHaveCount(0);
    await expect(page.getByText(/Reference:/)).toHaveCount(0);
  });

  test('a callback with no code asks to try again', async ({ page }) => {
    await page.goto(CALLBACK);
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in did not finish' })).toBeVisible();
    await expectRecoveryOptions(page);
  });

  test('a rejected code exchange shows the expired screen and hides the response body', async ({ page, consoleGuard }) => {
    consoleGuard.allow(EXCHANGE_FAILED_LOG);
    await seedOAuthState(page);
    await page.route('**/api/auth/token', (route) =>
      route.fulfill({ status: 400, json: { error: 'invalid_grant', error_description: RAW_DETAIL } })
    );
    await page.goto(`${CALLBACK}?code=abc&state=${STATE}`);
    await expect(page.getByRole('heading', { level: 1, name: 'That sign in expired' })).toBeVisible();
    await expect(page.getByText(RAW_DETAIL)).toHaveCount(0);
    await expectRecoveryOptions(page);
  });

  test('an unconfigured server is reported as a setup problem', async ({ page, consoleGuard }) => {
    consoleGuard.allow(EXCHANGE_FAILED_LOG);
    await seedOAuthState(page);
    await page.route('**/api/auth/token', (route) => route.fulfill({ status: 500, json: { error: 'oauth_not_configured' } }));
    await page.goto(`${CALLBACK}?code=abc&state=${STATE}`);
    await expect(page.getByRole('heading', { level: 1, name: 'This copy is not set up right' })).toBeVisible();
  });

  test('Try again starts a fresh Google sign in', async ({ page }) => {
    await page.route(GOOGLE_AUTH, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: 'google' }));
    await page.goto(`${CALLBACK}?error=access_denied`);
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.waitForURL(/accounts\.google\.com\/o\/oauth2\/v2\/auth/);
    expect(new URL(page.url()).searchParams.get('scope')).toContain('gmail.modify');
  });

  test('Try the demo opens the sample mailbox from the error screen', async ({ page }) => {
    await page.goto(`${CALLBACK}?error=access_denied`);
    await page.getByRole('link', { name: 'Try the demo' }).click();
    await expect(page).toHaveURL(/\/app\?demo=1/);
  });
});
