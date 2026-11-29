import type { Page } from '@playwright/test';
import {
  FIXED_NOW,
  emailRow,
  expect,
  goTo,
  mockAi,
  openDemo,
  openEmail,
  test,
  toast,
  unreadBadge,
} from '../fixtures';
import { searchTranslation } from '../search-filters';

const SUBJECT = 'Saturday hike?';
const main = (page: Page) => page.locator('#main-content');
const snoozeDialog = (page: Page) => page.getByRole('dialog', { name: 'Snooze' });
const presets = (page: Page) => snoozeDialog(page).getByRole('list', { name: 'Snooze until' });

const openClockedDemo = async (page: Page): Promise<void> => {
  await page.clock.install({ time: FIXED_NOW });
  await openDemo(page);
};

const openSnooze = async (page: Page, subject = SUBJECT): Promise<void> => {
  await openEmail(page, subject);
  await main(page).getByRole('button', { name: 'Snooze', exact: true }).click();
  await expect(snoozeDialog(page)).toBeVisible();
};

const snoozedList = (page: Page) => page.getByRole('region', { name: 'Snoozed' });

test.describe('snooze', () => {
  test('offers the four presets for a weekday morning, with exact wake times', async ({ page }) => {
    await openClockedDemo(page);
    await openSnooze(page);
    await expect(snoozeDialog(page)).toContainText(SUBJECT);
    const buttons = presets(page).getByRole('button');
    await expect(buttons.nth(0)).toHaveText(/^Later today\s*Wed, Nov 25, 12:00 PM$/);
    await expect(buttons.nth(1)).toHaveText(/^Tomorrow\s*Thu, Nov 26, 8:00 AM$/);
    await expect(buttons.nth(2)).toHaveText(/^This weekend\s*Sat, Nov 28, 8:00 AM$/);
    await expect(buttons.nth(3)).toHaveText(/^Next week\s*Mon, Nov 30, 8:00 AM$/);
    await expect(buttons.nth(4)).toHaveText('Pick date and time');
  });

  test('snoozing hides the message from the inbox and lists it under Snoozed', async ({ page }) => {
    await openClockedDemo(page);
    await openSnooze(page);
    await presets(page).getByRole('button', { name: /^Tomorrow/ }).click();
    await expect(toast(page, 'Snoozed until Thu, Nov 26, 8:00 AM')).toBeVisible();
    await expect(snoozeDialog(page)).toBeHidden();
    await expect(emailRow(page, SUBJECT)).toHaveCount(0);
    await goTo(page, 'snoozed');
    const item = snoozedList(page).getByRole('listitem').filter({ hasText: SUBJECT });
    await expect(item).toContainText('From Leo Park');
    await expect(item).toContainText('Returns Thu, Nov 26, 8:00 AM');
  });

  test('Undo in the toast puts the message straight back', async ({ page }) => {
    await openClockedDemo(page);
    await openSnooze(page);
    await presets(page).getByRole('button', { name: /^Tomorrow/ }).click();
    await toast(page, 'Snoozed until').getByRole('button', { name: 'Undo' }).click();
    await expect(emailRow(page, SUBJECT)).toBeVisible();
    await goTo(page, 'snoozed');
    await expect(page.getByText('Nothing snoozed')).toBeVisible();
  });

  test('Unsnooze now returns it to the inbox and empties the list', async ({ page }) => {
    await openClockedDemo(page);
    await openSnooze(page);
    await presets(page).getByRole('button', { name: /^Next week/ }).click();
    await goTo(page, 'snoozed');
    await snoozedList(page).getByRole('button', { name: 'Unsnooze now' }).click();
    await expect(page.getByText('Nothing snoozed')).toBeVisible();
    await goTo(page, 'inbox');
    await expect(emailRow(page, SUBJECT)).toBeVisible();
  });

  test('a snoozed message wakes up unread once its time passes while the app is open', async ({ page }) => {
    await openClockedDemo(page);
    const unreadBefore = await unreadBadge(page);
    await openSnooze(page);
    await presets(page).getByRole('button', { name: /^Later today/ }).click();
    await expect(emailRow(page, SUBJECT)).toHaveCount(0);
    await page.clock.fastForward('03:01:00');
    await expect(toast(page, '1 snoozed email is back in your inbox')).toBeVisible();
    await expect(emailRow(page, SUBJECT)).toHaveCount(1);
    await expect.poll(() => unreadBadge(page)).toBe(unreadBefore);
    await goTo(page, 'snoozed');
    await expect(page.getByText('Nothing snoozed')).toBeVisible();
  });

  test('a time earlier today is refused with a message', async ({ page }) => {
    await openClockedDemo(page);
    await openSnooze(page);
    await presets(page).getByRole('button', { name: 'Pick date and time' }).click();
    await snoozeDialog(page).getByRole('button', { name: /November 25(th)?, 2026/ }).click();
    await snoozeDialog(page).getByLabel('Time').fill('08:00');
    await snoozeDialog(page).getByRole('button', { name: 'Snooze until Wed, Nov 25, 8:00 AM' }).click();
    await expect(snoozeDialog(page).getByRole('alert')).toHaveText('Pick a time in the future');
    await expect(snoozeDialog(page)).toBeVisible();
  });

  test('past days cannot be picked in the calendar', async ({ page }) => {
    await openClockedDemo(page);
    await openSnooze(page);
    await presets(page).getByRole('button', { name: 'Pick date and time' }).click();
    await expect(snoozeDialog(page).getByRole('button', { name: /November 24(th)?, 2026/ })).toBeDisabled();
  });

  test('a custom date and time snoozes until exactly that moment', async ({ page }) => {
    await openClockedDemo(page);
    await openSnooze(page);
    await presets(page).getByRole('button', { name: 'Pick date and time' }).click();
    await snoozeDialog(page).getByRole('button', { name: /November 27(th)?, 2026/ }).click();
    await snoozeDialog(page).getByLabel('Time').fill('17:45');
    await snoozeDialog(page).getByRole('button', { name: 'Snooze until Fri, Nov 27, 5:45 PM' }).click();
    await expect(toast(page, 'Snoozed until Fri, Nov 27, 5:45 PM')).toBeVisible();
  });

  test('double-clicking a preset snoozes once', async ({ page }) => {
    await openClockedDemo(page);
    await openSnooze(page);
    await presets(page).getByRole('button', { name: /^Tomorrow/ }).dblclick();
    await expect(toast(page, 'Snoozed until')).toHaveCount(1);
    await goTo(page, 'snoozed');
    await expect(snoozedList(page).getByRole('listitem')).toHaveCount(1);
  });

  test('Escape closes the dialog without snoozing', async ({ demoPage: page }) => {
    await openSnooze(page);
    await page.keyboard.press('Escape');
    await expect(snoozeDialog(page)).toBeHidden();
    await expect(page.locator('#main-content').getByRole('heading', { level: 1, name: SUBJECT })).toBeVisible();
  });

  test('sent mail cannot be snoozed and the user is told why', async ({ demoPage: page }) => {
    await goTo(page, 'sent');
    await openEmail(page, 'dinner thursday?');
    await main(page).getByRole('button', { name: 'Snooze', exact: true }).click();
    await expect(toast(page, 'Only messages in your inbox can be snoozed')).toBeVisible();
    await expect(snoozeDialog(page)).toHaveCount(0);
  });

  test('a snoozed message that was trashed meanwhile does not wake back into the inbox', async ({ page, aiCalls }) => {
    await openClockedDemo(page);
    await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ json: searchTranslation({ subject: ['Saturday hike'] }) }));
    await openSnooze(page);
    await presets(page).getByRole('button', { name: /^Later today/ }).click();
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await page.getByRole('textbox', { name: 'Describe the mail you want to find' }).fill('the hike mail');
    await page.getByRole('textbox', { name: 'Describe the mail you want to find' }).press('Enter');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await openEmail(page, SUBJECT);
    await main(page).getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(toast(page, 'Moved to trash')).toBeVisible();
    await main(page).getByRole('button', { name: 'Clear search' }).click();
    await page.clock.fastForward('03:01:00');
    await expect(emailRow(page, SUBJECT)).toHaveCount(0);
  });
});
