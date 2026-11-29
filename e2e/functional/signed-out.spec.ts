import type { Page } from '@playwright/test';
import { emailRows, expect, test } from '../fixtures';

const SETUP_PATH = '**/api/setup';
const READY = { googleClientId: true, googleClientSecret: true, groqApiKey: true };
const SETUP_GUIDE = /docs\/self-hosting\.md$/;

const mockSetup = (page: Page, status: Record<string, boolean>) => page.route(SETUP_PATH, (route) => route.fulfill({ status: 200, json: status }));

test.describe('opening the app without a session', () => {
  test.beforeEach(({ page }) => mockSetup(page, READY));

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

test.describe('a server that is missing settings', () => {
  test('lists the missing settings and links the guide instead of a broken Sign in', async ({ page }) => {
    await mockSetup(page, { ...READY, googleClientSecret: false, groqApiKey: false });
    await page.goto('/app?demo=0');
    await expect(page.getByRole('heading', { level: 1, name: 'Finish setting up MailFlowAI' })).toBeVisible();
    const list = page.getByRole('list', { name: 'Missing settings' });
    await expect(list.getByText('GMAIL_CLIENT_SECRET')).toBeVisible();
    await expect(list.getByText('GROQ_API_KEY')).toBeVisible();
    await expect(list.getByText('NEXT_PUBLIC_GMAIL_CLIENT_ID')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Open the setup guide' })).toHaveAttribute('href', SETUP_GUIDE);
    await expect(page.getByRole('link', { name: 'Try the demo' })).toHaveAttribute('href', '/app?demo=1');
    await expect(page.getByRole('button', { name: 'Sign in with Google' })).toHaveCount(0);
  });

  test('a missing Groq key alone keeps sign in and says AI is off', async ({ page }) => {
    await mockSetup(page, { ...READY, groqApiKey: false });
    await page.goto('/app?demo=0');
    await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'GROQ_API_KEY' })).toBeVisible();
  });

  test('the setup route answers with booleans only', async ({ request }) => {
    const response = await request.get('/api/setup');
    expect(response.ok()).toBe(true);
    const body = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(['googleClientId', 'googleClientSecret', 'groqApiKey']);
    expect(Object.values(body).every((value) => typeof value === 'boolean')).toBe(true);
  });
});
