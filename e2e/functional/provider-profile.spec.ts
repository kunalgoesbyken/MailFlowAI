import type { Page } from '@playwright/test';
import {
  DEMO_URL,
  FIXED_NOW,
  SEND_SETTLE_TIMEOUT,
  composer,
  createLabel,
  demoProfileUrl,
  emailRow,
  emailRows,
  expect,
  fillComposer,
  goTo,
  mockAi,
  openComposer,
  openDemo,
  openEmail,
  sendComposer,
  test,
  toast,
  unreadBadge,
} from '../fixtures';

const IMAP_URL = demoProfileUrl('imap');
const GMAIL_URL = demoProfileUrl('gmail');
const MB = 1_000_000;
const SUBJECT = 'Saturday hike?';
const THREAD_SUBJECT = 'Re: Quote for a new ordering site?';
const THREAD_LENGTH = 3;
const RECIPIENT = 'hannah@kestrelfinch.example';
const DEMO_SENT_TOAST = 'Demo: not sent. A copy is in your Sent folder.';

const main = (page: Page) => page.locator('#main-content');
const articles = (page: Page) => main(page).getByRole('article');
const searchBox = (page: Page) => page.getByPlaceholder('Search mail ( / )');
const aiSearchBox = (page: Page) => page.getByRole('textbox', { name: 'Describe the mail you want to find' });
const gmailQueryBox = (page: Page) => page.getByRole('textbox', { name: 'Gmail search query' });
const fileInput = (page: Page) => composer(page).locator('input[type="file"]');
const sizedFile = (name: string, size: number) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.alloc(size, 1) });
const labelOption = (page: Page, name: string) =>
  page.getByRole('menuitemcheckbox', { name, exact: true }).or(page.getByRole('menuitemradio', { name, exact: true }));

const openClocked = async (page: Page, url: string): Promise<void> => {
  await page.clock.install({ time: FIXED_NOW });
  await openDemo(page, url);
};

const openLabelPicker = async (page: Page): Promise<void> => {
  await main(page).locator('header').getByRole('button', { name: 'Labels' }).click();
};

const applyFolder = async (page: Page, name: string): Promise<void> => {
  await openLabelPicker(page);
  await labelOption(page, name).click();
  await expect(page.getByRole('menu')).toBeHidden();
};

const mockFilters = (page: Page, aiCalls: Parameters<typeof mockAi>[1]) =>
  mockAi(page, aiCalls, '/api/ai/search', (route) =>
    route.fulfill({
      json: {
        query: 'from:"hannah" has:attachment category:promotions',
        filters: {
          words: [],
          excludeWords: [],
          from: ['hannah'],
          to: [],
          subject: [],
          labels: [],
          hasAttachment: true,
          fileType: '',
          after: '',
          before: '',
          status: [],
          folder: 'any',
          category: 'promotions',
          largerThanMb: 0,
        },
      },
    })
  );

const draftAiSearch = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Search with AI' }).click();
  await aiSearchBox(page).fill('mail from Hannah with attachments in promotions');
  await aiSearchBox(page).press('Enter');
};

const runAiSearch = async (page: Page): Promise<void> => {
  await draftAiSearch(page);
  await page.getByRole('form', { name: 'Review the search' }).getByRole('button', { name: 'Search', exact: true }).click();
};

test.describe('reduced provider profile: supported actions keep working', () => {
  test.beforeEach(async ({ page }) => {
    await openDemo(page, IMAP_URL);
  });

  test('archive removes the message and leaves the rest of the inbox alone', async ({ page }) => {
    const before = await emailRows(page).count();
    await openEmail(page, SUBJECT);
    await main(page).getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(toast(page, 'Archived')).toBeVisible();
    await expect(emailRow(page, SUBJECT)).toHaveCount(0);
    await expect(emailRows(page)).toHaveCount(before - 1);
  });

  test('opening marks read, Mark unread restores the badge', async ({ page }) => {
    const before = await unreadBadge(page);
    expect(before).toBeGreaterThan(0);
    await openEmail(page, SUBJECT);
    await expect.poll(() => unreadBadge(page)).toBe(before - 1);
    await main(page).getByRole('button', { name: 'Mark unread' }).click();
    await expect(emailRow(page, SUBJECT)).toBeVisible();
    await expect.poll(() => unreadBadge(page)).toBe(before);
  });

  test('a message can be moved into a folder and a second folder replaces the first', async ({ page }) => {
    await createLabel(page, 'Clients');
    await expect(toast(page, 'Created "Clients"')).toBeVisible();
    await createLabel(page, 'Vendors');
    await expect(toast(page, 'Created "Vendors"')).toBeVisible();
    await openEmail(page, SUBJECT);
    await applyFolder(page, 'Clients');
    await applyFolder(page, 'Vendors');
    await main(page).getByRole('button', { name: 'Back' }).click();
    await page.getByRole('button', { name: 'Refresh' }).click();
    await openEmail(page, SUBJECT);
    await openLabelPicker(page);
    await expect(labelOption(page, 'Vendors')).toBeChecked();
    await expect(labelOption(page, 'Clients')).not.toBeChecked();
  });

  test('plain search narrows the list and clearing it brings everything back', async ({ page }) => {
    const all = await emailRows(page).count();
    await searchBox(page).fill('hike');
    await expect(emailRows(page)).toHaveCount(1);
    await expect(emailRow(page, SUBJECT)).toBeVisible();
    await searchBox(page).fill('');
    await expect(emailRows(page)).toHaveCount(all);
  });

  test('a composed message is sent after the undo window and lands in Sent', async ({ page }) => {
    const subject = 'Quote for the ordering site';
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject, body: 'Around 4 weeks of work.' });
    await sendComposer(page);
    await expect(toast(page, DEMO_SENT_TOAST)).toBeVisible({ timeout: SEND_SETTLE_TIMEOUT });
    await goTo(page, 'sent');
    await expect(emailRow(page, subject)).toHaveCount(1);
    await openEmail(page, subject);
    await expect(articles(page)).toHaveCount(1);
    await expect(articles(page).last()).toContainText('Around 4 weeks of work.');
  });

  test('snooze hides the message, lists it under Snoozed and Unsnooze now returns it', async ({ page }) => {
    await openClocked(page, IMAP_URL);
    await openEmail(page, SUBJECT);
    await main(page).getByRole('button', { name: 'Snooze', exact: true }).click();
    await page.getByRole('dialog', { name: 'Snooze' }).getByRole('list', { name: 'Snooze until' }).getByRole('button', { name: /^Tomorrow/ }).click();
    await expect(toast(page, 'Snoozed until Thu, Nov 26, 8:00 AM')).toBeVisible();
    await expect(emailRow(page, SUBJECT)).toHaveCount(0);
    await goTo(page, 'snoozed');
    const item = page.getByRole('region', { name: 'Snoozed' }).getByRole('listitem').filter({ hasText: SUBJECT });
    await expect(item).toBeVisible();
    await item.getByRole('button', { name: 'Unsnooze now' }).click();
    await expect(page.getByText('Nothing snoozed')).toBeVisible();
    await goTo(page, 'inbox');
    await expect(emailRow(page, SUBJECT)).toBeVisible();
  });

  test('Insights opens without label counts', async ({ page }) => {
    await goTo(page, 'insights');
    await expect(page.getByRole('region', { name: 'Insights' })).toBeVisible();
  });

  test('the profile survives in-app navigation and a reload without the query', async ({ page }) => {
    await goTo(page, 'sent');
    await goTo(page, 'inbox');
    await page.goto('/app');
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });
    await openEmail(page, THREAD_SUBJECT);
    await expect(articles(page)).toHaveCount(1);
  });
});

test.describe('reduced provider profile: unsupported features are absent', () => {
  test.beforeEach(async ({ page }) => {
    await openDemo(page, IMAP_URL);
  });

  test('a conversation shows only the opened message because threads are unsupported', async ({ page }) => {
    await openEmail(page, THREAD_SUBJECT);
    await expect(articles(page)).toHaveCount(1);
  });

  test('the composer cap follows the provider limit instead of 18 MB', async ({ page }) => {
    await openComposer(page);
    await fileInput(page).setInputFiles(sizedFile('big.bin', 3 * MB + 1));
    await expect(toast(page, 'Attachments can total 3.0 MB. Left out: big.bin')).toBeVisible();
    await expect(composer(page).getByRole('button', { name: 'Remove big.bin' })).toHaveCount(0);
  });

  test('AI search shows no editable Gmail query and lists the filters it could not apply', async ({ page, aiCalls }) => {
    await mockFilters(page, aiCalls);
    await runAiSearch(page);
    await expect(page.getByText(/Not applied/)).toBeVisible();
    await expect(page.getByText(/Not applied/)).toContainText(/attachment/i);
    await expect(page.getByText(/Not applied/)).toContainText(/categor/i);
    await expect(gmailQueryBox(page)).toHaveCount(0);
    await expect(emailRow(page, 'Quote for a new ordering site?')).toHaveCount(2);
  });

  test('categories never appear on a message', async ({ page }) => {
    await expect(main(page).getByText(/CATEGORY_/)).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Labels' }).getByText(/CATEGORY_|Primary|Promotions/)).toHaveCount(0);
  });
});

test.describe('switching back to the default profile', () => {
  test('the default profile restores threads, the 18 MB cap and the editable Gmail query', async ({ page, aiCalls }) => {
    await openDemo(page, IMAP_URL);
    await openEmail(page, THREAD_SUBJECT);
    await expect(articles(page)).toHaveCount(1);

    await openDemo(page, GMAIL_URL);
    await openEmail(page, THREAD_SUBJECT);
    await expect(articles(page)).toHaveCount(THREAD_LENGTH);
    await main(page).getByRole('button', { name: 'Back' }).click();

    await openComposer(page);
    await fileInput(page).setInputFiles(sizedFile('big.bin', 18 * MB + 1));
    await expect(toast(page, 'Attachments can total 18.0 MB. Left out: big.bin')).toBeVisible();
    await composer(page).getByRole('button', { name: 'Close', exact: true }).click();

    await mockFilters(page, aiCalls);
    await draftAiSearch(page);
    await expect(page.getByRole('form', { name: 'Review the Gmail search' })).toBeVisible();
    await expect(gmailQueryBox(page)).toBeVisible();
    await expect(page.getByText(/Not applied/)).toHaveCount(0);
  });

  test('entering the demo without a provider returns to the default profile', async ({ page }) => {
    await openDemo(page, IMAP_URL);
    await openDemo(page, DEMO_URL);
    await openEmail(page, THREAD_SUBJECT);
    await expect(articles(page)).toHaveCount(THREAD_LENGTH);
  });

  for (const provider of ['outlook', 'IMAP', '', '__proto__', 'constructor', 'imap%00']) {
    test(`an unknown provider "${provider}" falls back to the default profile`, async ({ page }) => {
      await openDemo(page, demoProfileUrl(provider));
      await openEmail(page, THREAD_SUBJECT);
      await expect(articles(page)).toHaveCount(THREAD_LENGTH);
    });
  }

  test('Exit demo forgets the profile', async ({ page }) => {
    await openDemo(page, IMAP_URL);
    await page.getByRole('button', { name: 'Exit demo' }).first().click();
    await expect(page.getByRole('link', { name: 'Try the demo' }).first()).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('mailflow-demo-provider'))).toBeNull();
    await page.getByRole('link', { name: 'Try the demo' }).first().click();
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });
    await openEmail(page, THREAD_SUBJECT);
    await expect(articles(page)).toHaveCount(THREAD_LENGTH);
  });
});
