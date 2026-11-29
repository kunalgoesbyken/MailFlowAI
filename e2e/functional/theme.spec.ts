import type { Page } from '@playwright/test';
import { emailRows, expect, loadAllPages, openEmail, runCommand, test } from '../fixtures';

const html = (page: Page) => page.locator('html');
const toggle = (page: Page) => page.getByRole('button', { name: 'Toggle theme' });

test.describe('dark mode', () => {
  test.use({ colorScheme: 'light' });

  test('follows the system light scheme on first visit', async ({ demoPage: page }) => {
    await expect(html(page)).not.toHaveClass(/\bdark\b/);
  });

  test('the toggle switches to dark and back', async ({ demoPage: page }) => {
    await toggle(page).click();
    await expect(html(page)).toHaveClass(/\bdark\b/);
    await toggle(page).click();
    await expect(html(page)).not.toHaveClass(/\bdark\b/);
  });

  test('the choice survives a reload without flashing the other theme', async ({ demoPage: page }) => {
    await toggle(page).click();
    await expect(html(page)).toHaveClass(/\bdark\b/);
    await page.reload({ waitUntil: 'commit' });
    await expect(html(page)).toHaveClass(/\bdark\b/);
    await expect(emailRows(page).first()).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('ai-mail-theme'))).toBe('dark');
  });

  test('the palette command toggles the theme too', async ({ demoPage: page }) => {
    await runCommand(page, 'Toggle light and dark theme');
    await expect(html(page)).toHaveClass(/\bdark\b/);
  });

  test('rapid toggling ends in the state matching an odd or even number of clicks', async ({ demoPage: page }) => {
    for (let click = 0; click < 5; click += 1) await toggle(page).click();
    await expect(html(page)).toHaveClass(/\bdark\b/);
  });

  test('a plain HTML message follows the dark palette inside its frame', async ({ demoPage: page }) => {
    await loadAllPages(page);
    await toggle(page).click();
    await openEmail(page, 'Phishing sample');
    await expect(page.locator('#main-content iframe[title^="Message from"]')).toHaveAttribute('srcdoc', /color-scheme: dark/);
  });
});

test.describe('system dark scheme', () => {
  test.use({ colorScheme: 'dark' });

  test('starts dark when the system prefers dark', async ({ demoPage: page }) => {
    await expect(html(page)).toHaveClass(/\bdark\b/);
  });
});
