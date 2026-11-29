import type { Page } from '@playwright/test';
import {
  detailHeading,
  emailRow,
  emailRows,
  expect,
  indexedDbNames,
  openDemo,
  openEmail,
  test,
} from '../fixtures';

const banner = (page: Page) => page.getByRole('status').filter({ hasText: "You're in the demo." });
const offlineNotice = (page: Page) => page.getByRole('status').filter({ hasText: 'You are offline.' });

test.describe('reload and session', () => {
  test('the demo session survives a reload and a visit to /app without the query', async ({ demoPage: page }) => {
    await page.reload();
    await expect(banner(page)).toBeVisible();
    await page.goto('/app');
    await expect(banner(page)).toBeVisible();
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });
  });

  test('the demo flag is per tab: a fresh tab on /app is not in the demo', async ({ demoPage: page, context }) => {
    await expect(banner(page)).toBeVisible();
    const other = await context.newPage();
    await other.goto('/app');
    await expect(other.getByText('Loading MailFlowAI')).toHaveCount(0, { timeout: 15_000 });
    await expect(banner(other)).toHaveCount(0);
  });

  test('an open thread is closed after a reload and the list renders cleanly', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await page.reload();
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });
    await expect(detailHeading(page, 'Saturday hike?')).toHaveCount(0);
  });
});

test.describe('offline', () => {
  test('going offline shows a notice and the loaded inbox stays readable', async ({ demoPage: page, context }) => {
    await context.setOffline(true);
    await expect(offlineNotice(page)).toBeVisible();
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
    await openEmail(page, 'Two receipts missing for October');
    await expect(page.getByRole('article').first()).toContainText('Cloudnest Hosting, 24.00');
    await context.setOffline(false);
    await expect(offlineNotice(page)).toHaveCount(0);
  });

  test('flapping the connection does not duplicate the notice or the list', async ({ demoPage: page, context }) => {
    const rows = await emailRows(page).count();
    for (let flip = 0; flip < 4; flip += 1) {
      await context.setOffline(true);
      await expect(offlineNotice(page)).toHaveCount(1);
      await context.setOffline(false);
      await expect(offlineNotice(page)).toHaveCount(0);
    }
    await expect(emailRows(page)).toHaveCount(rows);
  });

  test.describe('with the service worker', () => {
    test.use({ serviceWorkers: 'allow' });

    test('reloading while offline shows the saved inbox instead of the landing page', async ({ page, context }) => {
      await openDemo(page);
      await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker?.controller)), { timeout: 20_000 }).toBe(true);
      await expect.poll(() => indexedDbNames(page), { timeout: 10_000 }).toContain('mailflow-offline-demo');
      await context.setOffline(true);
      await page.reload();
      await expect(page.getByRole('link', { name: 'Try the demo' })).toHaveCount(0);
      await expect(emailRow(page, 'Saturday hike?')).toBeVisible({ timeout: 20_000 });
      await expect(offlineNotice(page)).toBeVisible();
    });
  });
});
