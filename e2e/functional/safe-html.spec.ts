import type { Page, Request } from '@playwright/test';
import { emailRow, expect, loadAllPages, openEmail, test, xssMarker } from '../fixtures';

const SUBJECT = 'Phishing sample';
const SENDER = 'alerts@billing-cloudnest.example';
const SANDBOX_SCRIPT_BLOCKED = /^Blocked script execution in 'about:srcdoc' because the document's frame is sandboxed/;
const REMOTE_HOSTS = /^https?:\/\/([a-z0-9-]+\.)*billing-cloudnest\.example\//;

const frameElement = (page: Page) => page.locator('#main-content iframe[title^="Message from"]');
const frame = (page: Page) => page.frameLocator('#main-content iframe[title^="Message from"]');

const watchRemote = async (page: Page): Promise<Request[]> => {
  const seen: Request[] = [];
  await page.context().route(REMOTE_HOSTS, async (route) => {
    seen.push(route.request());
    await route.fulfill({ status: 204, body: '' });
  });
  return seen;
};

const openSample = async (page: Page): Promise<void> => {
  await loadAllPages(page);
  await openEmail(page, SUBJECT);
  await expect(frame(page).getByText('Cloudnest will never ask for your card number by email.')).toBeVisible();
};

test.describe('safe HTML rendering of a hostile message', () => {
  test.beforeEach(({ consoleGuard }) => consoleGuard.allow(SANDBOX_SCRIPT_BLOCKED));

  test('the subject and snippet in the list are plain text', async ({ demoPage: page }) => {
    await loadAllPages(page);
    const row = emailRow(page, SUBJECT);
    await expect(row).toContainText('<img src=x onerror="window.__mfXss=1">');
    await expect(row.locator('img')).toHaveCount(0);
    expect(await xssMarker(page)).toBeNull();
  });

  test('the list shows the real sender address, not only a display name that looks like another domain', async ({ demoPage: page }) => {
    await loadAllPages(page);
    await expect(emailRow(page, SUBJECT)).toContainText('billing-cloudnest.example');
  });

  test('the message card shows the real sender address next to the spoofed name', async ({ demoPage: page }) => {
    await openSample(page);
    await expect(page.locator('#main-content article').first()).toContainText(`<${SENDER}>`);
  });

  test('the frame is sandboxed without scripts and carries a locked-down CSP', async ({ demoPage: page }) => {
    await openSample(page);
    const sandbox = (await frameElement(page).getAttribute('sandbox')) ?? '';
    expect(sandbox.split(/\s+/)).not.toContain('allow-scripts');
    expect(sandbox.split(/\s+/)).not.toContain('allow-forms');
    await expect(frameElement(page)).toHaveAttribute('referrerpolicy', 'no-referrer');
    const srcdoc = (await frameElement(page).getAttribute('srcdoc')) ?? '';
    expect(srcdoc).toContain("default-src 'none'");
    expect(srcdoc).toContain("form-action 'none'");
  });

  test('scripts, event handlers, frames, forms and inputs are all removed', async ({ demoPage: page }) => {
    await openSample(page);
    const body = frame(page).locator('body');
    await expect(body.locator('script')).toHaveCount(0);
    await expect(body.locator('iframe, frame, object, embed')).toHaveCount(0);
    await expect(body.locator('form, input, button, textarea, select')).toHaveCount(0);
    await expect(body.locator('[onerror], [onload], [onclick]')).toHaveCount(0);
    expect(await xssMarker(page)).toBeNull();
  });

  test('javascript: links lose their target and clicking them does nothing', async ({ demoPage: page }) => {
    await openSample(page);
    const link = frame(page).getByText('Confirm your card');
    const href = (await link.getAttribute('href')) ?? '';
    expect(href.toLowerCase().replace(/\s/g, '')).not.toContain('javascript:');
    await link.click();
    expect(await xssMarker(page)).toBeNull();
    await expect(page).toHaveURL(/\/app/);
  });

  test('real links open in a new tab without referrer or opener', async ({ demoPage: page }) => {
    await openSample(page);
    const link = frame(page).getByRole('link', { name: 'Sign in to Cloudnest' });
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
    await expect(link).toHaveAttribute('rel', /noreferrer/);
  });

  test('remote images and trackers make no network request until allowed', async ({ demoPage: page }) => {
    const seen = await watchRemote(page);
    await openSample(page);
    await expect(page.getByText('1 tracker blocked')).toBeVisible();
    await expect(page.getByText('1 remote image hidden')).toBeVisible();
    await expect(frame(page).locator('img[src*="billing-cloudnest"]')).toHaveCount(0);
    expect(seen.map((request) => request.url())).toEqual([]);
  });

  test('Load images fetches the banner once but never the tracker pixel', async ({ demoPage: page }) => {
    const seen = await watchRemote(page);
    await openSample(page);
    await page.getByRole('button', { name: 'Load images' }).click();
    await expect(frame(page).getByRole('img', { name: 'Cloudnest banner' })).toHaveAttribute('src', /banner\.png$/);
    await expect.poll(() => seen.map((request) => new URL(request.url()).pathname)).toContain('/banner.png');
    expect(seen.map((request) => request.url()).some((url) => url.includes('open.gif'))).toBe(false);
    expect(seen.every((request) => !request.headers().referer)).toBe(true);
  });

  test('Always load from a sender persists for that sender and Stop revokes it', async ({ demoPage: page }) => {
    await watchRemote(page);
    await openSample(page);
    await page.getByRole('button', { name: `Always load from ${SENDER}` }).click();
    await expect(page.getByText(`Images from ${SENDER} load automatically`)).toBeVisible();
    await page.locator('#main-content').getByRole('button', { name: 'Back' }).click();
    await openEmail(page, SUBJECT);
    await expect(frame(page).getByRole('img', { name: 'Cloudnest banner' })).toHaveAttribute('src', /banner\.png$/);
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByText('1 remote image hidden')).toBeVisible();
  });

  test('a broken relative image keeps no src that could hit the app origin', async ({ demoPage: page }) => {
    await openSample(page);
    await expect(frame(page).getByRole('img', { name: 'Broken image' })).not.toHaveAttribute('src', /.+/);
  });

  test('the frame grows to fit the message instead of clipping it', async ({ demoPage: page }) => {
    await openSample(page);
    await expect.poll(async () => (await frameElement(page).boundingBox())?.height ?? 0).toBeGreaterThan(120);
  });
});
