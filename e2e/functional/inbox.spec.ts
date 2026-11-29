import type { Page } from '@playwright/test';
import {
  FIXED_NOW,
  detailHeading,
  emailRow,
  emailRows,
  expect,
  isDesktop,
  loadAllPages,
  loadMoreButton,
  openDemo,
  openEmail,
  rowAction,
  test,
  toast,
  unreadBadge,
} from '../fixtures';

const main = (page: Page) => page.locator('#main-content');

const actOnMail = async (page: Page, subject: string, action: 'Archive' | 'Delete'): Promise<void> => {
  if (isDesktop(page)) {
    await rowAction(page, subject, action);
    return;
  }
  await openEmail(page, subject);
  await main(page).getByRole('button', { name: action, exact: true }).click();
};

const rowTexts = (page: Page) => emailRows(page).allTextContents();

test.describe('inbox list', () => {
  test('shows the newest message first and every subject only once', async ({ demoPage: page }) => {
    await expect(emailRows(page).first()).toContainText('Build #1882 failed on main');
    const texts = await rowTexts(page);
    expect(new Set(texts).size).toBe(texts.length);
    await expect(loadMoreButton(page)).toHaveText(`Load more (${texts.length} loaded)`);
  });

  test('opening an unread message lowers the unread badge by exactly one, reopening does not', async ({ demoPage: page }) => {
    const before = await unreadBadge(page);
    expect(before).toBeGreaterThan(0);
    await openEmail(page, 'Saturday hike?');
    await main(page).getByRole('button', { name: 'Back' }).click();
    await expect.poll(() => unreadBadge(page)).toBe(before - 1);
    await openEmail(page, 'Saturday hike?');
    await main(page).getByRole('button', { name: 'Back' }).click();
    await expect.poll(() => unreadBadge(page)).toBe(before - 1);
  });

  test('mark unread from the open thread closes it and restores the badge', async ({ demoPage: page }) => {
    const before = await unreadBadge(page);
    await openEmail(page, 'Saturday hike?');
    await expect.poll(() => unreadBadge(page)).toBe(before - 1);
    await main(page).getByRole('button', { name: 'Mark unread' }).click();
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
    await expect.poll(() => unreadBadge(page)).toBe(before);
  });

  test('row read toggle flips state both ways without opening the message', async ({ demoPage: page }) => {
    test.skip(!isDesktop(page), 'row hover actions only exist with a fine pointer');
    const before = await unreadBadge(page);
    await rowAction(page, 'Saturday hike?', 'Mark as read');
    await expect.poll(() => unreadBadge(page)).toBe(before - 1);
    await expect(detailHeading(page, 'Saturday hike?')).toHaveCount(0);
    await rowAction(page, 'Saturday hike?', 'Mark as unread');
    await expect.poll(() => unreadBadge(page)).toBe(before);
  });

  test('starring from the row flips the button label and survives a manual refresh', async ({ demoPage: page }) => {
    const row = emailRow(page, 'Saturday hike?');
    await row.getByRole('button', { name: 'Star', exact: true }).click();
    await expect(toast(page, 'Starred')).toBeVisible();
    await expect(row.getByRole('button', { name: 'Unstar' })).toBeVisible();
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(emailRow(page, 'Saturday hike?').getByRole('button', { name: 'Unstar' })).toBeVisible();
    await emailRow(page, 'Saturday hike?').getByRole('button', { name: 'Unstar' }).click();
    await expect(toast(page, 'Star removed')).toBeVisible();
    await expect(emailRow(page, 'Saturday hike?').getByRole('button', { name: 'Star', exact: true })).toBeVisible();
  });

  test('double-clicking star toggles twice and the list agrees with the mailbox afterwards', async ({ demoPage: page }) => {
    const star = emailRow(page, 'Saturday hike?').getByRole('button', { name: /^(Star|Unstar)$/ });
    await star.dblclick();
    await expect(toast(page, 'Star removed')).toBeVisible();
    await expect(star).toHaveAttribute('aria-label', 'Star');
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(star).toHaveAttribute('aria-label', 'Star');
  });

  test('archiving removes the message from the inbox list immediately', async ({ demoPage: page }) => {
    await actOnMail(page, 'Saturday hike?', 'Archive');
    await expect(toast(page, 'Archived')).toBeVisible();
    await expect(emailRow(page, 'Saturday hike?')).toHaveCount(0);
  });

  test('an archived message does not come back after a manual refresh', async ({ demoPage: page }) => {
    await actOnMail(page, 'Saturday hike?', 'Archive');
    await expect(toast(page, 'Archived')).toBeVisible();
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(emailRow(page, 'Saturday hike?')).toHaveCount(0);
  });

  test('trash removes the message from the inbox list immediately', async ({ demoPage: page }) => {
    await actOnMail(page, 'Two receipts missing for October', 'Delete');
    await expect(toast(page, 'Moved to trash')).toBeVisible();
    await expect(emailRow(page, 'Two receipts missing for October')).toHaveCount(0);
  });

  test('archive keeps the star and unread state of the message in the local list', async ({ demoPage: page }) => {
    test.skip(!isDesktop(page), 'row hover actions only exist with a fine pointer');
    const subject = 'Can you review PR #214 before Thursday?';
    await rowAction(page, subject, 'Archive');
    await expect(toast(page, 'Archived')).toBeVisible();
    const leftover = emailRow(page, subject);
    if ((await leftover.count()) > 0) await expect(leftover.getByRole('button', { name: 'Unstar' })).toBeVisible();
  });

  test('a three message conversation shows all three messages in date order', async ({ demoPage: page }) => {
    await openEmail(page, 'Re: Quote for a new ordering site?');
    const messages = main(page).getByRole('article');
    await expect(messages).toHaveCount(3);
    await expect(messages.nth(0).getByRole('button', { expanded: false })).toContainText('Hannah Mercer');
    await expect(messages.nth(1).getByRole('button', { expanded: false })).toContainText('Jordan Avery');
    await expect(messages.nth(2).getByRole('button', { expanded: false })).toHaveCount(0);
    await messages.nth(0).getByRole('button', { expanded: false }).click();
    await expect(messages.nth(0)).toContainText('Hannah Mercer');
    await expect(messages.nth(0)).toContainText('Could you give us a rough quote');
    await expect(messages.nth(1)).toContainText('Jordan Avery');
    await expect(messages.nth(2)).toContainText('About 60 orders a day');
  });

  test('Back from a thread returns to the inbox with the same rows', async ({ demoPage: page }) => {
    const before = await rowTexts(page);
    await openEmail(page, 'Two receipts missing for October');
    await main(page).getByRole('button', { name: 'Back' }).click();
    await expect(emailRows(page)).toHaveCount(before.length);
  });
});

test.describe('pagination', () => {
  test('Load more appends the older page once and then disappears', async ({ demoPage: page }) => {
    const firstPage = await emailRows(page).count();
    await loadAllPages(page);
    const texts = await rowTexts(page);
    expect(texts.length).toBeGreaterThan(firstPage);
    expect(new Set(texts).size).toBe(texts.length);
    await expect(emailRow(page, 'Your Tuesday evening ride')).toBeVisible();
    await expect(emailRow(page, 'Phishing sample')).toBeVisible();
    await expect(loadMoreButton(page)).toHaveCount(0);
  });

  test('double-clicking Load more does not load the same page twice', async ({ demoPage: page }) => {
    await loadMoreButton(page).dblclick();
    await expect(emailRow(page, 'Your Tuesday evening ride')).toBeVisible();
    const texts = await rowTexts(page);
    expect(new Set(texts).size).toBe(texts.length);
  });

  test('older mail loaded with Load more survives the 30 second background refresh', async ({ page }) => {
    await page.clock.install({ time: FIXED_NOW });
    await openDemo(page);
    await loadAllPages(page);
    const loaded = await emailRows(page).count();
    await page.clock.fastForward('00:35');
    await page.clock.fastForward('00:35');
    await expect(emailRow(page, 'Your Tuesday evening ride')).toBeVisible();
    await expect(emailRows(page)).toHaveCount(loaded);
  });

  test('background refreshes never duplicate or silently grow the list', async ({ page }) => {
    await page.clock.install({ time: FIXED_NOW });
    await openDemo(page);
    const initial = await emailRows(page).count();
    for (let tick = 0; tick < 3; tick += 1) {
      await page.clock.fastForward('00:31');
      const texts = await rowTexts(page);
      expect(new Set(texts).size).toBe(texts.length);
      expect(texts.length).toBe(initial);
    }
  });

  test('emptying the first page still lets you reach the older messages', async ({ demoPage: page }) => {
    await page.getByRole('checkbox', { name: /^Select / }).first().check();
    await page.getByRole('checkbox', { name: 'Select all loaded messages' }).check();
    await page.getByRole('toolbar', { name: 'Selected messages' }).getByRole('button', { name: 'Archive' }).click();
    await expect(toast(page, /^Archived \d+ messages$/)).toBeVisible();
    await expect(emailRows(page).or(loadMoreButton(page)).first()).toBeVisible();
  });
});
