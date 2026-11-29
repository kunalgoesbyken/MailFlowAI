import type { Locator, Page } from '@playwright/test';
import { emailRows, expect, goTo, test, type View } from '../fixtures';
import { hasSidebar } from '../layout/helpers';

const MIN_NAME_WIDTH_PX = 60;
const MIN_BAR_WIDTH_PX = 8;
const COLUMN_HEADERS_MIN_WIDTH_PX = 640;
const OAKLINE = 'deals@oakline.example';

const FOOTERS: [View, string][] = [
  ['snoozed', 'Snoozed mail returns to your inbox'],
  ['waiting', 'A thread leaves this list when someone else replies'],
  ['automations', 'Rules run only while MailFlow is open'],
];

const main = (page: Page): Locator => page.locator('#main-content');

const followsContent = (footer: Locator): Promise<{ position: string; gap: number }> =>
  footer.evaluate((element) => ({
    position: getComputedStyle(element).position,
    gap: element.getBoundingClientRect().top - (element.previousElementSibling?.getBoundingClientRect().bottom ?? 0),
  }));

const expectFlowing = async (footer: Locator): Promise<void> => {
  const { position, gap } = await followsContent(footer.last());
  expect(position).toBe('static');
  expect(gap).toBeGreaterThanOrEqual(-1);
};

const scanCleanup = async (page: Page): Promise<void> => {
  await goTo(page, 'cleanup');
  await page.getByRole('button', { name: 'Scan inbox' }).click();
  await expect(page.getByRole('button', { name: 'Rescan' })).toBeVisible({ timeout: 15_000 });
};

const scanInsights = async (page: Page): Promise<void> => {
  await goTo(page, 'insights');
  await main(page).getByRole('button', { name: 'Scan mailbox' }).click();
  await expect(main(page).getByRole('heading', { name: /^Inbox health:/ })).toBeVisible({ timeout: 15_000 });
};

test.describe('footer notes flow in the page', () => {
  for (const [view, text] of FOOTERS) {
    test(`${view}: the note is in the document flow after the content`, async ({ demoPage: page }) => {
      await goTo(page, view);
      await expectFlowing(main(page).getByText(text));
    });
  }

  test('insights: the privacy note is in the document flow after the charts', async ({ demoPage: page }) => {
    await scanInsights(page);
    await expectFlowing(main(page).getByText(/^Insights read only labels and the From/));
  });

  test('cleanup: the scope note is in the document flow after the sender list', async ({ demoPage: page }) => {
    await scanCleanup(page);
    await expectFlowing(main(page).getByText('Counts cover the scanned range only.'));
  });
});

test.describe('cleanup rows', () => {
  test('every sender name is visible and the numbers say what they are', async ({ demoPage: page }) => {
    await scanCleanup(page);
    const row = page.getByRole('checkbox', { name: `Select ${OAKLINE}` }).locator('..');
    const name = row.getByText('Oakline Outfitters');
    await expect(name).toBeVisible();
    expect((await name.boundingBox())?.width ?? 0).toBeGreaterThan(MIN_NAME_WIDTH_PX);
    if ((page.viewportSize()?.width ?? 0) >= COLUMN_HEADERS_MIN_WIDTH_PX) {
      const headers = main(page).getByText('Sender', { exact: true }).locator('..');
      for (const header of ['Sender', 'Emails', 'Unread', 'Read', 'Last']) await expect(headers.getByText(header, { exact: true })).toBeVisible();
    } else {
      await expect(row).toContainText(/3 emails, 1 unread, \d+% read/);
    }
  });

  test('the unsubscribe action stays inside the row and the row does not scroll sideways', async ({ demoPage: page }) => {
    await scanCleanup(page);
    const row = page.getByRole('checkbox', { name: `Select ${OAKLINE}` }).locator('..');
    const rowBox = await row.boundingBox();
    const action = await row.getByRole('button', { name: 'Unsubscribe' }).boundingBox();
    expect(action && rowBox ? action.x + action.width <= rowBox.x + rowBox.width + 1 : false).toBe(true);
    expect(await row.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('insights charts', () => {
  test('ranked bars have a visible length and rows have the same height with or without an action', async ({ demoPage: page }) => {
    await scanInsights(page);
    const table = main(page).getByRole('table', { name: 'Top senders' });
    const topBar = table.locator('tbody tr').first().locator('td span[aria-hidden] > span').first();
    expect((await topBar.boundingBox())?.width ?? 0).toBeGreaterThan(MIN_BAR_WIDTH_PX);
    const heights = await table.locator('tbody tr').evaluateAll((rows) => rows.map((row) => Math.round(row.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);
  });

  test('the unread tile says it counts the whole inbox, not the loaded mail', async ({ demoPage: page }) => {
    await scanInsights(page);
    const tile = main(page).getByRole('term').filter({ hasText: 'Unread in whole inbox' });
    await expect(tile).toBeVisible();
    await expect(main(page).getByText("Gmail's count. The sidebar counts loaded mail.")).toBeVisible();
  });

  test('there is one Scan mailbox button, with a clear scan size control', async ({ demoPage: page }) => {
    await goTo(page, 'insights');
    await expect(main(page).getByRole('button', { name: 'Scan mailbox' })).toHaveCount(1);
    await expect(main(page).getByRole('combobox', { name: 'Number of messages to scan' })).toBeVisible();
  });
});

test.describe('phone chrome', () => {
  test('the first mail row starts in the top part of the screen and the search field is not cut short', async ({ demoPage: page }) => {
    test.skip(hasSidebar(page), 'phone layout only');
    const viewport = page.viewportSize();
    const row = await emailRows(page).first().boundingBox();
    expect((row?.y ?? Number.POSITIVE_INFINITY) / (viewport?.height ?? 1)).toBeLessThanOrEqual(0.45);
    const search = await page.getByRole('textbox', { name: 'Search mail' }).boundingBox();
    expect(search?.width ?? 0).toBeGreaterThanOrEqual(120);
  });

  test('the top bar holds the menu and search, with the other controls in the menu and the view strip', async ({ demoPage: page }) => {
    test.skip(hasSidebar(page), 'phone layout only');
    await expect(page.getByRole('navigation', { name: 'App actions' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Switch to (light|dark) theme$/ })).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Views' }).locator('xpath=..').getByRole('button', { name: 'Toggle assistant' })).toBeVisible();
  });
});
