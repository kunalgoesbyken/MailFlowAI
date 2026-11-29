import type { Page } from '@playwright/test';
import {
  DEMO_ACCOUNT,
  GROQ_KEY_HEADER,
  SANDBOX_SCRIPT_BLOCKED,
  creditsHeaders,
  emailRow,
  expect,
  fulfillStream,
  goTo,
  hasSidebar,
  indexedDbNames,
  isDesktop,
  localStorageKeys,
  loadAllPages,
  mockAi,
  mockChat,
  openDemo,
  openEmail,
  openNavDrawer,
  openPalette,
  runCommand,
  sidebar,
  test,
  textChunks,
  toast,
  uiStream,
} from '../fixtures';

const MAX_BANNER_HEIGHT_PX = 64;
const banner = (page: Page) => page.getByRole('status').filter({ hasText: "You're in the demo." });
const landing = (page: Page) => page.getByRole('link', { name: 'Try the demo' }).first();
const demoDatabase = (name: string): string => `${name}-demo`;
const REMOTE_IMAGE_HOSTS = /^https?:\/\/([a-z0-9-]+\.)*billing-cloudnest\.example\//;
const isDemoKey = (key: string): boolean => key.endsWith('-demo') || key.includes(DEMO_ACCOUNT);

const exitDemo = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Exit demo' }).first().click();
  await expect(page).toHaveURL((url) => url.pathname === '/');
  await expect(landing(page)).toBeVisible();
};

const appDatabases = async (page: Page): Promise<string[]> =>
  (await indexedDbNames(page)).filter((name) => name.startsWith('mailflow-'));

const demoKeys = async (page: Page): Promise<string[]> => (await localStorageKeys(page)).filter(isDemoKey);

test.describe('demo session', () => {
  test('the banner says nothing is sent and links to the source safely', async ({ demoPage: page }) => {
    await expect(banner(page)).toContainText('Sample mailbox, nothing is sent.');
    const source = banner(page).getByRole('link', { name: 'Open source on GitHub' });
    await expect(source).toHaveAttribute('target', '_blank');
    await expect(source).toHaveAttribute('rel', /noopener/);
  });

  test('the banner is one compact line, can be dismissed, and Exit demo stays reachable', async ({ demoPage: page }) => {
    const box = await banner(page).boundingBox();
    expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(MAX_BANNER_HEIGHT_PX);
    await banner(page).getByRole('button', { name: 'Dismiss demo notice' }).click();
    await expect(banner(page)).toHaveCount(0);
    if (!hasSidebar(page)) await openNavDrawer(page);
    await expect(sidebar(page).getByRole('button', { name: 'Exit demo' })).toBeVisible();
  });

  test('the sidebar footer names the demo account and offers Exit demo instead of the account switcher', async ({ demoPage: page }) => {
    test.skip(!isDesktop(page), 'the account footer lives in the desktop sidebar');
    await expect(sidebar(page).getByText(`Demo (${DEMO_ACCOUNT})`)).toBeVisible();
    await expect(sidebar(page).getByRole('button', { name: 'Exit demo' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Account: / })).toHaveCount(0);
  });

  test('the add-account command is not offered inside the demo', async ({ demoPage: page }) => {
    await openPalette(page);
    await page.getByRole('combobox', { name: 'Search commands and emails' }).fill('Add another Google account');
    await expect(page.getByRole('option').filter({ hasText: 'Add another Google account' })).toHaveCount(0);
  });

  test('Exit demo lands on the home page and /app no longer opens the demo', async ({ demoPage: page }) => {
    await exitDemo(page);
    expect(await page.evaluate(() => sessionStorage.getItem('mailflow-demo'))).toBeNull();
    await page.goto('/app');
    await expect(page.getByText('Loading MailFlowAI')).toHaveCount(0, { timeout: 15_000 });
    await expect(banner(page)).toHaveCount(0);
    await expect(emailRow(page, 'Saturday hike?')).toHaveCount(0);
  });

  test('?demo=0 leaves the demo even with the session flag set', async ({ demoPage: page }) => {
    await page.goto('/app?demo=0');
    await expect(page.getByText('Loading MailFlowAI')).toHaveCount(0, { timeout: 15_000 });
    await expect(banner(page)).toHaveCount(0);
  });

  test('re-entering the demo starts from a fresh sample mailbox', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await page.locator('#main-content').getByRole('button', { name: 'Archive', exact: true }).click();
    await exitDemo(page);
    await landing(page).click();
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible({ timeout: 20_000 });
  });

  test('two demo tabs have independent mailboxes', async ({ demoPage: page, context }) => {
    const second = await context.newPage();
    await openDemo(second);
    await openEmail(page, 'Saturday hike?');
    await page.locator('#main-content').getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(toast(page, 'Archived')).toBeVisible();
    await second.getByRole('button', { name: 'Refresh' }).click();
    await expect(emailRow(second, 'Saturday hike?')).toBeVisible();
  });
});

test.describe('nothing from the demo is left behind after Exit demo', () => {
  test('the offline inbox copy of the demo mailbox is deleted', async ({ demoPage: page }) => {
    await expect.poll(() => appDatabases(page), { timeout: 10_000 }).toContain(demoDatabase('mailflow-offline'));
    await exitDemo(page);
    expect(await appDatabases(page)).toEqual([]);
  });

  test('automation rules and history created in the demo are deleted', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/rule', (route) =>
      route.fulfill({ json: { rule: { name: 'Star hikes', match: 'all', conditions: [{ field: 'subject', value: 'hike' }], actions: [{ type: 'star' }] } } })
    );
    await goTo(page, 'automations');
    await page.getByLabel('Describe a rule in your own words').fill('star hikes');
    await page.getByRole('button', { name: 'Create rule' }).click();
    await page.getByRole('button', { name: 'Save and turn on' }).click();
    await expect(page.getByRole('region', { name: 'Rules' })).toContainText('Star hikes');
    await expect.poll(() => appDatabases(page)).toContain(demoDatabase('mailflow-rules'));
    await exitDemo(page);
    expect(await appDatabases(page)).toEqual([]);
  });

  test('insights computed in the demo are deleted', async ({ demoPage: page }) => {
    await goTo(page, 'insights');
    await page.getByRole('region', { name: 'Insights' }).getByRole('button', { name: 'Scan mailbox' }).first().click();
    await expect.poll(() => appDatabases(page), { timeout: 15_000 }).toContain(demoDatabase('mailflow-insights'));
    await exitDemo(page);
    expect(await appDatabases(page)).toEqual([]);
  });

  test('no demo-scoped localStorage keys survive', async ({ demoPage: page }) => {
    await runCommand(page, 'Settings: Snippets');
    await page.getByLabel('Trigger').fill('sig');
    await page.getByLabel('Text to insert').fill('Demo signature');
    await page.getByRole('button', { name: 'Add snippet' }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Not now' }).click();
    await expect.poll(() => demoKeys(page)).toContainEqual(expect.stringContaining('mailflow-snippets'));
    await exitDemo(page);
    expect(await demoKeys(page)).toEqual([]);
  });

  test('a remote-image allowance granted in the demo does not survive', async ({ demoPage: page, consoleGuard }) => {
    consoleGuard.allow(SANDBOX_SCRIPT_BLOCKED);
    await page.context().route(REMOTE_IMAGE_HOSTS, (route) => route.fulfill({ status: 204, body: '' }));
    await loadAllPages(page);
    await openEmail(page, 'Phishing sample');
    await page.getByRole('button', { name: 'Always load from alerts@billing-cloudnest.example' }).click();
    await expect(page.getByText('Images from alerts@billing-cloudnest.example load automatically')).toBeVisible();
    await exitDemo(page);
    const stored = await page.evaluate(() => localStorage.getItem('mailflow-remote-images') ?? '');
    expect(stored).not.toContain(DEMO_ACCOUNT);
  });

  test('using AI in the demo keeps no key and no credit state in the browser', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(textChunks('hi from the mock')), creditsHeaders(4)));
    const panel = page.getByRole('complementary', { name: 'Assistant' });
    if (!(await panel.isVisible())) await page.getByRole('button', { name: 'Toggle assistant' }).click();
    await panel.getByPlaceholder('Ask the assistant').fill('hello');
    await panel.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(panel.getByText('hi from the mock')).toBeVisible();
    await expect(panel.getByText('4 of 5 AI credits left today', { exact: true })).toBeVisible();
    const stored = await page.evaluate(() => JSON.stringify([...Object.entries(localStorage), ...Object.entries(sessionStorage)]));
    expect(stored).not.toMatch(/groq|credit/i);
    expect(aiCalls.filter((call) => GROQ_KEY_HEADER in call.headers)).toEqual([]);
    await exitDemo(page);
    expect(await demoKeys(page)).toEqual([]);
    expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => /groq/i.test(key)))).toEqual([]);
  });
});
