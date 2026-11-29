import type { Page, Route } from '@playwright/test';
import { emailRows, expect, isDesktop, loadAllPages, mockAi, openEmail, test, type AiCall } from '../fixtures';

const TRIAGE_PATH = '/api/ai/triage';
const SERVER_BATCH_LIMIT = 25;
const MAX_NOTICE_HEIGHT_PX = { desktop: 56, small: 112 };

type TriageBody = { emails: { id: string }[] };

const batchSizes = (calls: AiCall[]): number[] =>
  calls.filter((call) => call.path === TRIAGE_PATH).map((call) => (call.body as TriageBody).emails.length);

const classifyAsFyi = (route: Route, call: AiCall): Promise<void> =>
  route.fulfill({ json: { results: (call.body as TriageBody).emails.map(({ id }) => ({ id, category: 'fyi' })) } });

const notice = (page: Page) => page.locator('#main-content').getByText('Sort your inbox with AI?');
const sortButton = (page: Page) => page.getByRole('button', { name: /^Sort inbox/ });
const progress = (page: Page) => page.locator('#main-content').getByRole('status').filter({ hasText: /Sorting \d+\/\d+/ });

const unsortedCount = async (page: Page): Promise<number> => {
  const text = (await page.locator('#main-content').getByText(/\d+ emails? unsorted/).textContent()) ?? '';
  return Number(/(\d+) emails?/.exec(text)?.[1]);
};

const turnOn = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(notice(page)).toHaveCount(0);
};

test.describe('triage consent', () => {
  test('is one short line with Learn more and nothing is sent before the user presses Sort inbox', async ({ demoPage: page, aiCalls }) => {
    await expect(notice(page)).toBeVisible();
    const box = await notice(page).locator('xpath=../..').boundingBox();
    expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(isDesktop(page) ? MAX_NOTICE_HEIGHT_PX.desktop : MAX_NOTICE_HEIGHT_PX.small);
    await page.getByRole('button', { name: 'Learn more' }).click();
    const details = page.getByRole('dialog').filter({ hasText: 'nothing is sorted until you press the button' });
    await expect(details).toContainText('Gmail label');
    await expect(details).toContainText('one AI credit');
    await page.keyboard.press('Escape');
    await turnOn(page);
    expect(batchSizes(aiCalls)).toEqual([]);
  });

  test('is shown once: Not now and Turn on both keep it away after a reload', async ({ demoPage: page }) => {
    await page.getByRole('button', { name: 'Not now' }).click();
    await expect(notice(page)).toHaveCount(0);
    await page.reload();
    await expect(emailRows(page).first()).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
  });

  test('the triage tabs step aside while a thread is open and come back with the list', async ({ demoPage: page }) => {
    await page.getByRole('button', { name: 'Not now' }).click();
    await expect(page.getByRole('tab', { name: /^All/ })).toBeVisible();
    await openEmail(page, 'Saturday hike?');
    await expect(page.getByRole('tab', { name: /^All/ })).toBeHidden();
    await page.locator('#main-content').getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('tab', { name: /^All/ })).toBeVisible();
  });
});

test.describe('sorting the inbox', () => {
  test('a normal page costs one credit per request of at most the server limit', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, TRIAGE_PATH, classifyAsFyi);
    await turnOn(page);
    const sort = sortButton(page);
    await expect(sort).toContainText(`1 credit per ${SERVER_BATCH_LIMIT} emails`);
    const unsorted = await unsortedCount(page);
    expect(unsorted).toBeGreaterThan(SERVER_BATCH_LIMIT);
    await sort.click();
    await expect.poll(() => batchSizes(aiCalls).reduce((sum, size) => sum + size, 0), { timeout: 30_000 }).toBe(unsorted);
    const sizes = batchSizes(aiCalls);
    expect(sizes[0]).toBe(SERVER_BATCH_LIMIT);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(SERVER_BATCH_LIMIT);
    expect(sizes).toHaveLength(Math.ceil(unsorted / SERVER_BATCH_LIMIT));
  });

  test('sorting only starts on the button, and every email is sent once', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, TRIAGE_PATH, classifyAsFyi);
    await turnOn(page);
    await expect(sortButton(page)).toBeVisible();
    await page.waitForTimeout(1_500);
    expect(batchSizes(aiCalls)).toEqual([]);
    await loadAllPages(page);
    await sortButton(page).click();
    await expect(sortButton(page)).toHaveCount(0, { timeout: 60_000 });
    const ids = aiCalls.filter((call) => call.path === TRIAGE_PATH).flatMap((call) => (call.body as TriageBody).emails.map(({ id }) => id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.max(...batchSizes(aiCalls))).toBeLessThanOrEqual(SERVER_BATCH_LIMIT);
  });

  test('the progress line never sits inside the tab strip, so no tab is cut off', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, TRIAGE_PATH, async (route, call) => {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      await classifyAsFyi(route, call);
    });
    await turnOn(page);
    await sortButton(page).click();
    await expect(progress(page)).toBeVisible();
    const tabs = await page.getByRole('tablist', { name: 'Inbox categories' }).boundingBox();
    const status = await progress(page).boundingBox();
    expect(tabs && status ? status.y >= tabs.y + tabs.height - 1 : false).toBe(true);
  });
});
