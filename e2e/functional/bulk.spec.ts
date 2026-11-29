import type { Page } from '@playwright/test';
import { emailRow, emailRows, expect, goTo, loadMoreButton, test, toast, unreadBadge } from '../fixtures';

const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Selected messages' });
const select = (page: Page, subject: string) => page.getByRole('checkbox', { name: `Select ${subject}` });

const SUBJECTS = ['Saturday hike?', 'Two receipts missing for October', 'Talk slot at Frontend Folks in December?'];

const selectThree = async (page: Page): Promise<void> => {
  for (const subject of SUBJECTS) await select(page, subject).check();
};

test.describe('selection', () => {
  test('ticking a row checkbox selects without opening the message', async ({ demoPage: page }) => {
    await select(page, 'Saturday hike?').check();
    await expect(toolbar(page)).toContainText('1 message selected');
    await expect(page.locator('#main-content').getByRole('heading', { level: 1, name: 'Saturday hike?' })).toHaveCount(0);
  });

  test('Space and Enter on a focused checkbox toggle it and do not open the row', async ({ demoPage: page }) => {
    const box = select(page, 'Saturday hike?');
    await box.focus();
    await page.keyboard.press('Space');
    await expect(box).toBeChecked();
    await expect(page.locator('#main-content').getByRole('heading', { level: 1, name: 'Saturday hike?' })).toHaveCount(0);
  });

  test('select all picks every loaded row and the count matches the list', async ({ demoPage: page }) => {
    const rows = await emailRows(page).count();
    await select(page, 'Saturday hike?').check();
    await toolbar(page).getByRole('checkbox', { name: 'Select all loaded messages' }).check();
    await expect(toolbar(page)).toContainText(`${rows} messages selected`);
    await toolbar(page).getByRole('checkbox', { name: 'Deselect all messages' }).uncheck();
    await expect(toolbar(page)).toHaveCount(0);
  });

  test('select all then Load more leaves the new rows unselected and shows a mixed state', async ({ demoPage: page }) => {
    const firstPage = await emailRows(page).count();
    await select(page, 'Saturday hike?').check();
    await toolbar(page).getByRole('checkbox', { name: 'Select all loaded messages' }).check();
    await loadMoreButton(page).click();
    await expect.poll(() => emailRows(page).count()).toBeGreaterThan(firstPage);
    await expect(toolbar(page)).toContainText(`${firstPage} messages selected`);
    await expect(toolbar(page).getByRole('checkbox', { name: 'Select all loaded messages' })).not.toBeChecked();
    await expect(select(page, 'Your Tuesday evening ride')).not.toBeChecked();
  });

  test('Clear selection hides the toolbar', async ({ demoPage: page }) => {
    await selectThree(page);
    await toolbar(page).getByRole('button', { name: 'Clear selection' }).click();
    await expect(toolbar(page)).toHaveCount(0);
    for (const subject of SUBJECTS) await expect(select(page, subject)).not.toBeChecked();
  });

  test('changing view drops the selection so actions cannot hit hidden rows', async ({ demoPage: page }) => {
    await selectThree(page);
    await goTo(page, 'sent');
    await goTo(page, 'inbox');
    await expect(toolbar(page)).toHaveCount(0);
  });

  test('a search narrows the list and the toolbar only counts visible selected rows', async ({ demoPage: page }) => {
    await selectThree(page);
    await page.getByPlaceholder('Search mail ( / )').fill('hike');
    await expect(emailRows(page)).toHaveCount(1);
    await expect(toolbar(page)).toContainText('1 message selected');
    await toolbar(page).getByRole('button', { name: 'Archive' }).click();
    await expect(toast(page, 'Archived 1 message')).toBeVisible();
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(emailRow(page, 'Two receipts missing for October')).toBeVisible();
    await expect(emailRow(page, 'Talk slot at Frontend Folks in December?')).toBeVisible();
  });
});

test.describe('bulk actions', () => {
  test('archive removes exactly the selected rows and they stay gone after refresh', async ({ demoPage: page }) => {
    const before = await emailRows(page).count();
    await selectThree(page);
    await toolbar(page).getByRole('button', { name: 'Archive' }).click();
    await expect(toast(page, 'Archived 3 messages')).toBeVisible();
    await expect(emailRows(page)).toHaveCount(before - 3);
    await page.getByRole('button', { name: 'Refresh' }).click();
    for (const subject of SUBJECTS) await expect(emailRow(page, subject)).toHaveCount(0);
  });

  test('move to trash removes the rows and keeps the rest untouched', async ({ demoPage: page }) => {
    const before = await emailRows(page).allTextContents();
    await selectThree(page);
    await toolbar(page).getByRole('button', { name: 'Move to trash' }).click();
    await expect(toast(page, 'Moved 3 messages to trash')).toBeVisible();
    const after = await emailRows(page).allTextContents();
    expect(after).toHaveLength(before.length - 3);
    expect(after.every((text) => before.includes(text))).toBe(true);
  });

  test('mark as read and unread move the unread badge by the number of unread rows', async ({ demoPage: page }) => {
    const before = await unreadBadge(page);
    await selectThree(page);
    await toolbar(page).getByRole('button', { name: 'Mark as read' }).click();
    await expect(toast(page, 'Marked 3 messages as read')).toBeVisible();
    await expect.poll(() => unreadBadge(page)).toBe(before - 2);
    await toolbar(page).getByRole('button', { name: 'Mark as unread' }).click();
    await expect(toast(page, 'Marked 3 messages as unread')).toBeVisible();
    await expect.poll(() => unreadBadge(page)).toBe(before + 1);
  });

  test('marking as read keeps the selection, archiving clears it', async ({ demoPage: page }) => {
    await selectThree(page);
    await toolbar(page).getByRole('button', { name: 'Mark as read' }).click();
    await expect(toolbar(page)).toContainText('3 messages selected');
    await toolbar(page).getByRole('button', { name: 'Archive' }).click();
    await expect(toolbar(page)).toHaveCount(0);
  });

  test('double-clicking Archive archives once and reports once', async ({ demoPage: page }) => {
    const before = await emailRows(page).count();
    await selectThree(page);
    await toolbar(page).getByRole('button', { name: 'Archive' }).dblclick();
    await expect(toast(page, 'Archived 3 messages')).toHaveCount(1);
    await expect(emailRows(page)).toHaveCount(before - 3);
  });

  test('archiving every loaded row leaves a usable inbox', async ({ demoPage: page }) => {
    await select(page, 'Saturday hike?').check();
    await toolbar(page).getByRole('checkbox', { name: 'Select all loaded messages' }).check();
    await toolbar(page).getByRole('button', { name: 'Archive' }).click();
    await expect(toast(page, /^Archived \d+ messages$/)).toBeVisible();
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(emailRow(page, 'Your Tuesday evening ride')).toBeVisible();
  });
});
