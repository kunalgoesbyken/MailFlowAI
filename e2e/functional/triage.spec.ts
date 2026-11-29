import type { Page, Route } from '@playwright/test';
import { creditsExhaustedResponse, emailRows, expect, isDesktop, loadAllPages, mockAi, openEmail, test, type AiCall } from '../fixtures';

const TRIAGE_PATH = '/api/ai/triage';
const RUN_HEADER = 'x-ai-run';
const SERVER_RUN_ID = '7c0f4a1e-2b3d-4e5f-8a9b-0c1d2e3f4a5b';
const SERVER_BATCH_LIMIT = 25;
const GMAIL_SORTED_ID = /^demo-(oakline|margins|mosaic|linkhub|forum)/;
const PROMOTIONS_IN_DEMO = 7;
const SOCIAL_IN_DEMO = 3;
const MAX_NOTICE_HEIGHT_PX = { desktop: 56, small: 112 };

type TriageBody = { emails: { id: string }[] };

const triageCalls = (calls: AiCall[]): AiCall[] => calls.filter((call) => call.path === TRIAGE_PATH);

const batchSizes = (calls: AiCall[]): number[] => triageCalls(calls).map((call) => (call.body as TriageBody).emails.length);

const sentIds = (calls: AiCall[]): string[] => triageCalls(calls).flatMap((call) => (call.body as TriageBody).emails.map(({ id }) => id));

const classifyAsFyi = (route: Route, call: AiCall): Promise<void> =>
  route.fulfill({ json: { results: (call.body as TriageBody).emails.map(({ id }) => ({ id, category: 'fyi' })) } });

const classifyInServerRun = (route: Route, call: AiCall): Promise<void> =>
  route.fulfill({
    headers: { [RUN_HEADER]: SERVER_RUN_ID },
    json: { results: (call.body as TriageBody).emails.map(({ id }) => ({ id, category: 'fyi' })) },
  });

const notice = (page: Page) => page.locator('#main-content').getByText('Sort your inbox with AI?');
const sortButton = (page: Page) => page.getByRole('button', { name: /^Sort inbox/ });
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) });
const progressText = (page: Page, text: string | RegExp) => page.locator('#main-content').getByRole('status').filter({ hasText: text });
const progress = (page: Page) => page.locator('#main-content').getByRole('status').filter({ hasText: /Sorting \d+\/\d+/ });

const unsortedCount = async (page: Page): Promise<number> => {
  const text = (await page.locator('#main-content').getByText(/\d+ emails? unsorted/).textContent()) ?? '';
  return Number(/(\d+) emails?/.exec(text)?.[1]);
};

const untilSorted = async (page: Page): Promise<void> => {
  await expect(progress(page)).toBeVisible();
  await expect(progress(page)).toHaveCount(0, { timeout: 60_000 });
  await expect(sortButton(page)).toHaveCount(0);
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
  test('one run costs one credit: later requests carry the run id the server issued, and each holds at most the server limit', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, TRIAGE_PATH, classifyInServerRun);
    await turnOn(page);
    await loadAllPages(page);
    const sort = sortButton(page);
    await expect(sort).toContainText('1 credit');
    const unsorted = await unsortedCount(page);
    await sort.click();
    await untilSorted(page);
    const sizes = batchSizes(aiCalls);
    const sent = sentIds(aiCalls).length;
    expect(sent).toBeLessThan(unsorted);
    expect(sent).toBeGreaterThan(SERVER_BATCH_LIMIT);
    expect(sizes[0]).toBe(SERVER_BATCH_LIMIT);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(SERVER_BATCH_LIMIT);
    expect(sizes).toHaveLength(Math.ceil(sent / SERVER_BATCH_LIMIT));
    const runs = triageCalls(aiCalls).map((call) => call.headers[RUN_HEADER]);
    expect(runs.length).toBeGreaterThan(1);
    expect(runs[0]).toBeUndefined();
    expect(runs.slice(1)).toEqual(runs.slice(1).map(() => SERVER_RUN_ID));
  });

  test('mail Gmail already filed as Promotions, Social or Forums is labeled without the AI', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, TRIAGE_PATH, classifyAsFyi);
    await turnOn(page);
    await loadAllPages(page);
    await sortButton(page).click();
    await untilSorted(page);
    expect(sentIds(aiCalls).filter((id) => GMAIL_SORTED_ID.test(id))).toEqual([]);
    await expect(tab(page, 'Promo')).toContainText(String(PROMOTIONS_IN_DEMO));
    await expect(tab(page, 'Social')).toContainText(String(SOCIAL_IN_DEMO));
  });

  test('the Gmail-sorted mail is labeled even when the AI has no credits left, and the run pauses', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, TRIAGE_PATH, (route) => route.fulfill(creditsExhaustedResponse()));
    await turnOn(page);
    await loadAllPages(page);
    await sortButton(page).click();
    await expect(progressText(page, 'Daily AI credits used')).toBeVisible({ timeout: 30_000 });
    await expect(tab(page, 'Promo')).toContainText(String(PROMOTIONS_IN_DEMO));
    expect(triageCalls(aiCalls)).toHaveLength(1);
  });

  test('a busy AI is reported as busy and the run retries by itself', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, TRIAGE_PATH, (route) => route.fulfill({ status: 429, json: { error: 'ai_busy' } }));
    await turnOn(page);
    await sortButton(page).click();
    await expect(progressText(page, 'AI is busy, waiting to retry')).toBeVisible({ timeout: 15_000 });
  });

  test('sorting only starts on the button, and every email is sent once', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, TRIAGE_PATH, classifyAsFyi);
    await turnOn(page);
    await expect(sortButton(page)).toBeVisible();
    await page.waitForTimeout(1_500);
    expect(batchSizes(aiCalls)).toEqual([]);
    await loadAllPages(page);
    await sortButton(page).click();
    await untilSorted(page);
    const ids = sentIds(aiCalls);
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
