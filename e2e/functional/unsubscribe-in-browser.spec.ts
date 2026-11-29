import type { Page, Request } from '@playwright/test';
import { expect, goTo, test, toast } from '../fixtures';
import { installGoogleIdentity } from '../google-identity';
import { LIVE_PATH, routeGmail, type MockMailbox } from '../layout/helpers';

const ACCOUNT = 'unsubscribe-tester@mailflow.test';
const SENDER = 'news@acme-news.net';
const SENDER_HOST = 'lists.acme-news.net';
const UNSUBSCRIBE_URL = `https://${SENDER_HOST}/unsubscribe/abc123`;
const UNSAFE_SENDER = 'promo@sketchy-shop.net';
const UNSAFE_URL = 'https://192.168.0.10/unsubscribe/abc123';
const ONE_CLICK = 'List-Unsubscribe=One-Click';
const SETUP_READY = { googleClientId: true, groqApiKey: true };

const newsletter = (id: string, from: string, url: string) => ({
  id,
  from: `Newsletter <${from}>`,
  subject: `Weekly digest ${id}`,
  body: 'Read the latest.',
  headers: { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': ONE_CLICK },
});

const MAILBOX: MockMailbox = {
  account: ACCOUNT,
  messages: [newsletter('n1', SENDER, UNSUBSCRIBE_URL), newsletter('n2', UNSAFE_SENDER, UNSAFE_URL)],
};

const openCleanup = async (page: Page): Promise<void> => {
  await installGoogleIdentity(page, { token: 'unsubscribe-token' });
  await routeGmail(page, MAILBOX);
  await page.route('**/api/setup', (route) => route.fulfill({ json: SETUP_READY }));
  await page.goto(LIVE_PATH);
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await goTo(page, 'cleanup');
  await page.getByRole('button', { name: 'Scan inbox' }).click();
  await expect(page.getByRole('button', { name: 'Rescan' })).toBeVisible({ timeout: 15_000 });
};

const senderRow = (page: Page, email: string) => page.getByRole('checkbox', { name: `Select ${email}` }).locator('..');

test.describe('one-click unsubscribe from the browser', () => {
  test('posts the RFC 8058 body straight to the sender and says the request was sent', async ({ page }) => {
    const posted: Request[] = [];
    const ours: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).hostname === 'localhost') ours.push(new URL(request.url()).pathname);
    });
    await page.route(`https://${SENDER_HOST}/**`, (route) => {
      posted.push(route.request());
      return route.fulfill({ status: 200, body: '' });
    });
    await openCleanup(page);
    await senderRow(page, SENDER).getByRole('button', { name: 'Unsubscribe' }).click();
    await expect(toast(page, 'Unsubscribe request sent to')).toBeVisible();

    expect(posted).toHaveLength(1);
    expect(posted[0].method()).toBe('POST');
    expect(posted[0].url()).toBe(UNSUBSCRIBE_URL);
    expect(posted[0].postData()).toBe(ONE_CLICK);
    expect(posted[0].headers()['content-type']).toContain('application/x-www-form-urlencoded');
    expect(posted[0].headers().authorization).toBeUndefined();
    expect(posted[0].headers().cookie).toBeUndefined();
    expect(ours.filter((path) => path.includes('unsubscribe'))).toEqual([]);
  });

  test('refuses a link that points at an IP address and sends nothing', async ({ page }) => {
    const reached: string[] = [];
    await page.route('https://192.168.0.10/**', (route) => {
      reached.push(route.request().url());
      return route.abort();
    });
    await openCleanup(page);
    await senderRow(page, UNSAFE_SENDER).getByRole('button', { name: 'Unsubscribe' }).click();
    await expect(toast(page, 'This unsubscribe link is not allowed')).toBeVisible();
    expect(reached).toEqual([]);
  });

  test('says the sender could not be reached when the request fails', async ({ page }) => {
    await page.route(`https://${SENDER_HOST}/**`, (route) => route.abort('failed'));
    await openCleanup(page);
    await senderRow(page, SENDER).getByRole('button', { name: 'Unsubscribe' }).click();
    await expect(toast(page, 'Could not reach the sender')).toBeVisible();
  });
});
