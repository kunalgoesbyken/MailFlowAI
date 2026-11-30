import type { Page } from '@playwright/test';
import { chooseOption } from '../choose-option';
import { expect, goTo, mockAi, neverRespond, test, xssMarker } from '../fixtures';

const view = (page: Page) => page.getByRole('region', { name: 'Insights' });

const scan = async (page: Page): Promise<void> => {
  await goTo(page, 'insights');
  await view(page).getByRole('button', { name: 'Scan mailbox' }).first().click();
};

test.describe('insights', () => {
  test('before a scan it explains what is read and offers to scan', async ({ demoPage: page }) => {
    await goTo(page, 'insights');
    await expect(view(page).getByText('See how your inbox is doing')).toBeVisible();
    await expect(view(page)).toContainText('never their content');
  });

  test('a scan of the demo mailbox produces the health summary and stats', async ({ demoPage: page }) => {
    await scan(page);
    await expect(view(page).getByRole('heading', { name: /^Inbox health:/ })).toBeVisible({ timeout: 15_000 });
    await expect(view(page).getByRole('alert')).toHaveCount(0);
    await expect(view(page).getByRole('term').filter({ hasText: /^Received$/ })).toBeVisible();
    await expect(view(page).getByRole('table', { name: 'Top senders' })).toContainText('Oakline Outfitters');
  });

  test('the scan reports a complete sample for a small mailbox', async ({ demoPage: page }) => {
    await scan(page);
    await expect(view(page).getByText(/^Complete: all \d+ messages in your mailbox/)).toBeVisible({ timeout: 15_000 });
  });

  test('cancelling a scan keeps the previous state and says so', async ({ demoPage: page }) => {
    await goTo(page, 'insights');
    await chooseOption(page, view(page).getByRole('combobox', { name: 'Number of messages to scan' }), '5,000');
    const cancelled = page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const section = document.querySelector('section[aria-label="Insights"]');
          const findCancel = () => [...(section?.querySelectorAll('button') ?? [])].find((button) => button.textContent?.trim() === 'Cancel');
          const observer = new MutationObserver(() => {
            const cancel = findCancel();
            if (!cancel) return;
            observer.disconnect();
            cancel.click();
            resolve();
          });
          observer.observe(section ?? document.body, { childList: true, subtree: true });
        })
    );
    await view(page).getByRole('button', { name: 'Scan mailbox' }).first().click();
    await cancelled;
    await expect(view(page).getByRole('status')).toContainText('Scan cancelled. Your previous results are unchanged.');
    await expect(view(page).getByRole('button', { name: /^(Scan mailbox|Rescan)$/ }).first()).toBeEnabled();
  });

  test('the weekly digest shows AI text safely and a failure is reported in place', async ({ demoPage: page, aiCalls }) => {
    let attempts = 0;
    await mockAi(page, aiCalls, '/api/ai/insights', async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.fulfill({ status: 429, json: { error: 'slow down' } });
        return;
      }
      await route.fulfill({ json: { summary: 'Quiet week. <img src=x onerror="window.__mfXss=1">', suggestions: [] } });
    });
    await scan(page);
    const digest = view(page).getByRole('region', { name: 'Weekly digest' });
    await digest.getByRole('button', { name: 'Write weekly digest' }).click({ timeout: 15_000 });
    await expect(digest.getByRole('alert')).toHaveText('Too many AI requests. Wait a moment and try again.');
    await digest.getByRole('button', { name: 'Write weekly digest' }).click();
    await expect(digest).toContainText('Quiet week. <img src=x onerror="window.__mfXss=1">');
    expect(await xssMarker(page)).toBeNull();
  });

  test('a hung digest request leaves the rest of Insights usable', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/insights', () => neverRespond());
    await scan(page);
    const digest = view(page).getByRole('region', { name: 'Weekly digest' });
    await digest.getByRole('button', { name: 'Write weekly digest' }).click({ timeout: 15_000 });
    await expect(digest.getByRole('button', { name: 'Write weekly digest' })).toBeDisabled();
    await goTo(page, 'inbox');
    await goTo(page, 'insights');
    await expect(view(page).getByRole('heading', { name: /^Inbox health:/ })).toBeVisible();
  });

  test('Unsubscribe next to a newsletter opens Cleanup filtered to that sender', async ({ demoPage: page }) => {
    await scan(page);
    const newsletters = view(page).getByRole('table', { name: 'Top newsletters' });
    await newsletters.getByRole('button', { name: /^Unsubscribe from Oakline Outfitters/ }).click({ timeout: 15_000 });
    await expect(page.getByRole('textbox', { name: 'Search senders' }).or(page.getByText(/Scan your latest inbox emails/)).first()).toBeVisible();
  });
});
