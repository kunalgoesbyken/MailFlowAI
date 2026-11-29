import type { Page } from '@playwright/test';
import {
  CREDITS_LIMIT,
  assistantPanel,
  creditsHeaders,
  expect,
  fulfillStream,
  goTo,
  mockChat,
  openEmail,
  resetIn,
  test,
  textChunks,
  uiStream,
} from '../fixtures';
import { openAssistant } from '../layout/helpers';

const indicator = (page: Page) => page.getByRole('img', { name: /AI credits left today$/ });

const stubCredits = (page: Page, remaining: number) =>
  page.route('**/api/ai/credits', (route) =>
    route.fulfill({
      status: 200,
      headers: creditsHeaders(remaining, resetIn(6)),
      json: { limit: CREDITS_LIMIT, remaining, resetAt: resetIn(6) },
    })
  );

test.describe('credits in the top bar', () => {
  test('the remaining credits are visible without opening the assistant', async ({ demoPage: page }) => {
    await expect(indicator(page)).toHaveCount(1);
    await expect(indicator(page)).toHaveText(`${CREDITS_LIMIT}/${CREDITS_LIMIT}`);
    await expect(indicator(page)).toHaveAttribute('aria-label', `${CREDITS_LIMIT} of ${CREDITS_LIMIT} AI credits left today`);
  });

  test('the count follows every AI response', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(textChunks('hello')), creditsHeaders(4)));
    await openAssistant(page);
    await page.getByPlaceholder('Ask the assistant').fill('hi');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(assistantPanel(page).getByText('hello')).toBeVisible();
    await expect(indicator(page)).toHaveText(`4/${CREDITS_LIMIT}`);
  });

  test('an empty allowance still shows as 0 of the total', async ({ page }) => {
    await stubCredits(page, 0);
    await page.goto('/app?demo=1');
    await expect(indicator(page)).toHaveText(`0/${CREDITS_LIMIT}`);
  });
});

test.describe('AI buttons show what they cost', () => {
  test('rules', async ({ demoPage: page }) => {
    await goTo(page, 'automations');
    await expect(page.getByRole('button', { name: /^Create rule/ })).toContainText('1 credit');
  });

  test('the weekly digest', async ({ demoPage: page }) => {
    await goTo(page, 'insights');
    await page.locator('#main-content').getByRole('button', { name: 'Scan mailbox' }).click();
    await expect(page.getByRole('button', { name: /^Write weekly digest/ })).toContainText('1 credit', { timeout: 15_000 });
  });

  test('the inbox digest and sorting say how many emails one credit covers', async ({ demoPage: page }) => {
    await expect(page.getByRole('button', { name: /^Digest/ })).toContainText('1 credit');
    await page.getByRole('button', { name: 'Turn on' }).click();
    await expect(page.getByRole('button', { name: /^Sort inbox/ })).toContainText('1 credit per 25 emails');
  });

  test('suggest replies and reply with AI', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await expect(page.getByRole('button', { name: /^Reply with AI/ })).toContainText('1 credit');
  });
});
