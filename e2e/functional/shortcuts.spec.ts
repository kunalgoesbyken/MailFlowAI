import type { Page } from '@playwright/test';
import {
  composer,
  detailHeading,
  emailRow,
  emailRows,
  expect,
  openEmail,
  test,
  toast,
  unreadBadge,
} from '../fixtures';

const NEWEST = [
  '[fernhollow/checkout] Build #1882 failed on main',
  'Can you review PR #214 before Thursday?',
  '[fernhollow/checkout] Mina requested your review on #214',
  'Re: quick question about your website',
  'Saturday hike?',
];

const help = (page: Page) => page.getByRole('dialog', { name: 'Keyboard shortcuts' });
const press = (page: Page, key: string) => page.locator('body').press(key);
const main = (page: Page) => page.locator('#main-content');

test.describe('keyboard shortcuts', () => {
  test('? opens the help with every group, Escape closes it', async ({ demoPage: page }) => {
    await press(page, '?');
    await expect(help(page)).toBeVisible();
    for (const group of ['General', 'Move around', 'Act on the open email', 'In the composer']) {
      await expect(help(page).getByRole('region', { name: group })).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(help(page)).toBeHidden();
  });

  test('c opens the composer and typing c inside it does not open another', async ({ demoPage: page }) => {
    await press(page, 'c');
    await expect(composer(page)).toHaveCount(1);
    await composer(page).getByPlaceholder('Subject').pressSequentially('ccc');
    await expect(composer(page)).toHaveCount(1);
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('ccc');
  });

  test('j and k walk the list in order and stop at the first message', async ({ demoPage: page }) => {
    await press(page, 'j');
    await expect(detailHeading(page, NEWEST[0])).toBeVisible();
    await press(page, 'j');
    await expect(detailHeading(page, NEWEST[1])).toBeVisible();
    await press(page, 'k');
    await expect(detailHeading(page, NEWEST[0])).toBeVisible();
    await press(page, 'k');
    await expect(detailHeading(page, NEWEST[0])).toBeVisible();
  });

  test('rapid j presses land on the right thread with its own content', async ({ demoPage: page }) => {
    for (let step = 0; step < NEWEST.length; step += 1) await press(page, 'j');
    await expect(detailHeading(page, 'Saturday hike?')).toBeVisible();
    await expect(main(page).getByRole('article')).toHaveCount(1);
    await expect(main(page).getByRole('article')).toContainText('weather looks good for Saturday');
  });

  test('j at the end of the list stays on the last message', async ({ demoPage: page }) => {
    const total = await emailRows(page).count();
    for (let step = 0; step < total + 2; step += 1) await press(page, 'j');
    await expect(main(page).getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test('Escape closes the open message', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await press(page, 'Escape');
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
  });

  test('r replies and f forwards the open message', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await press(page, 'r');
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Re: Saturday hike?');
    await composer(page).getByRole('button', { name: 'Close', exact: true }).click();
    await press(page, 'f');
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Fwd: Saturday hike?');
  });

  test('s stars the open message', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await press(page, 's');
    await expect(toast(page, 'Starred')).toBeVisible();
    await press(page, 'Escape');
    await expect(emailRow(page, 'Saturday hike?').getByRole('button', { name: 'Unstar' })).toBeVisible();
  });

  test('e archives the open message and it leaves the list', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await press(page, 'e');
    await expect(toast(page, 'Archived')).toBeVisible();
    await expect(emailRow(page, 'Saturday hike?')).toHaveCount(0);
  });

  test('# moves the open message to trash and it leaves the list', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await press(page, '#');
    await expect(toast(page, 'Moved to trash')).toBeVisible();
    await expect(emailRow(page, 'Saturday hike?')).toHaveCount(0);
  });

  test('u marks the open message unread and returns to the list', async ({ demoPage: page }) => {
    const before = await unreadBadge(page);
    await openEmail(page, 'Saturday hike?');
    await press(page, 'u');
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
    await expect.poll(() => unreadBadge(page)).toBe(before);
  });

  test('h opens the snooze dialog for the open message', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await press(page, 'h');
    await expect(page.getByRole('dialog', { name: 'Snooze' })).toContainText('Saturday hike?');
  });

  test('message shortcuts do nothing when no message is open', async ({ demoPage: page }) => {
    for (const key of ['r', 'f', 's', 'e', '#', 'u', 'h']) await press(page, key);
    await expect(composer(page)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: /Archived|Moved to trash|Starred/ })).toHaveCount(0);
  });

  test('shortcuts are paused while typing in the search box', async ({ demoPage: page }) => {
    const search = page.getByPlaceholder('Search mail ( / )');
    await search.click();
    await page.keyboard.type('jkc#');
    await expect(search).toHaveValue('jkc#');
    await expect(composer(page)).toHaveCount(0);
  });

  test('shortcuts are paused while a dialog is open', async ({ demoPage: page }) => {
    await press(page, '?');
    await page.keyboard.press('c');
    await page.keyboard.press('j');
    await expect(composer(page)).toHaveCount(0);
    await expect(main(page).getByRole('heading', { level: 1 })).toHaveCount(0);
  });

  test('modifier combinations do not trigger single-key shortcuts', async ({ demoPage: page }) => {
    await page.keyboard.press('Alt+KeyC');
    await page.keyboard.press('Control+KeyC');
    await page.keyboard.press('Shift+KeyJ');
    await expect(composer(page)).toHaveCount(0);
  });
});
