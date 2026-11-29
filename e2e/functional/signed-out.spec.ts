import { emailRows, expect, test } from '../fixtures';

test.describe('opening the app without a session', () => {
  test('shows a sign-in screen instead of an empty mailbox', async ({ page }) => {
    await page.goto('/app');
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in to your inbox' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Try the demo' })).toHaveAttribute('href', '/app?demo=1');
    await expect(page.getByRole('complementary', { name: 'Mailboxes' })).toHaveCount(0);
    await expect(page.getByText('No messages')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test('the landing page sign-in link ends on the same screen', async ({ page }) => {
    await page.goto('/app?demo=0');
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in to your inbox' })).toBeVisible();
  });

  test('Try the demo opens the sample mailbox', async ({ page }) => {
    await page.goto('/app');
    await page.getByRole('link', { name: 'Try the demo' }).click();
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'Sign in to your inbox' })).toHaveCount(0);
  });
});
