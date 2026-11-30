import type { Page } from '@playwright/test';
import { chooseOption } from '../choose-option';
import {
  DEMO_ACCOUNT,
  FIXED_NOW,
  UNDO_WINDOW_MS,
  composer,
  expect,
  fillComposer,
  goTo,
  hasSidebar,
  isDesktop,
  navButton,
  openComposer,
  openDemo,
  openEmail,
  openNavDrawer,
  runCommand,
  sendComposer,
  test,
  toast,
} from '../fixtures';

const MINUTE_MS = 60_000;
const PAST_THREE_DAYS_MS = (3 * 24 * 60 + 5) * MINUTE_MS;
const OSKAR_SUBJECT = 'Re: Invoice #4471 has the wrong VAT number';
const waitingList = (page: Page) => page.getByRole('region', { name: 'Waiting on reply' });
const entry = (page: Page, subject: string) => waitingList(page).getByRole('listitem').filter({ hasText: subject });

const openClockedDemo = async (page: Page): Promise<void> => {
  await page.clock.install({ time: FIXED_NOW });
  await openDemo(page);
};

test.describe('waiting on reply', () => {
  test('the seeded overdue reminder is listed as due with its recipient', async ({ demoPage: page }) => {
    await goTo(page, 'waiting');
    const item = entry(page, OSKAR_SUBJECT);
    await expect(item).toContainText('To oskar@paperkite.example');
    await expect(item).toContainText('Follow-up due');
  });

  test('the due count shows on the Waiting navigation item', async ({ demoPage: page }) => {
    if (!hasSidebar(page)) await openNavDrawer(page);
    await expect(navButton(page, 'waiting')).toContainText('1');
  });

  test('the due reminder toast links straight to the Waiting view', async ({ demoPage: page }) => {
    const notice = toast(page, '1 sent email is still waiting for a reply');
    await expect(notice).toBeVisible();
    await notice.getByRole('button', { name: 'View' }).click();
    await expect(entry(page, OSKAR_SUBJECT)).toBeVisible();
  });

  test('Nudge opens a follow-up draft addressed to the person and keeps a single Re:', async ({ demoPage: page }) => {
    await goTo(page, 'waiting');
    await entry(page, OSKAR_SUBJECT).getByRole('button', { name: 'Nudge' }).click();
    const dialog = composer(page);
    await expect(dialog.getByPlaceholder('To')).toHaveValue('oskar@paperkite.example');
    await expect(dialog.getByPlaceholder('Subject')).toHaveValue(OSKAR_SUBJECT);
    await expect(dialog.getByPlaceholder('Write your message')).toHaveValue(/Just following up on my last message/);
  });

  test('Stop watching removes the thread and the due count', async ({ demoPage: page }) => {
    await goTo(page, 'waiting');
    await entry(page, OSKAR_SUBJECT).getByRole('button', { name: 'Stop watching' }).click();
    await expect(page.getByText('Nothing waiting on a reply')).toBeVisible();
    await goTo(page, 'inbox');
    await goTo(page, 'waiting');
    await expect(page.getByText('Nothing waiting on a reply')).toBeVisible();
  });

  test('Follow up if no reply on a sent message starts a 3 day reminder', async ({ demoPage: page }) => {
    await goTo(page, 'sent');
    await openEmail(page, 'dinner thursday?');
    await runCommand(page, 'Follow up if no reply');
    await expect(toast(page, 'Watching this conversation. You will be reminded in 3 days if nobody replies.')).toBeVisible();
    await goTo(page, 'waiting');
    const item = entry(page, 'dinner thursday?');
    await expect(item).toContainText('To leo.park@postbox.example');
    await expect(item).toContainText('Reminds in 3 days');
  });

  test('Follow up on a message you received never waits for a reply from yourself', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await runCommand(page, 'Follow up if no reply');
    await goTo(page, 'waiting');
    await expect(waitingList(page)).not.toContainText(`To ${DEMO_ACCOUNT}`);
  });

  test('a reminder chosen in the composer is created only after the message really sends', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: 'carla@frontendfolks.example', subject: 'Talk slot yes', body: 'Count me in.' });
    await chooseOption(page, composer(page).getByRole('button', { name: /^Remind me if no reply/ }), 'Remind if no reply in 1 day', 'menuitemradio');
    await sendComposer(page);
    await goTo(page, 'waiting');
    await expect(entry(page, 'Talk slot yes')).toHaveCount(0);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'inbox');
    await goTo(page, 'waiting');
    await expect(entry(page, 'Talk slot yes')).toContainText('Reminds tomorrow');
  });

  test('an undone send leaves no reminder behind and restores the picker choice', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: 'carla@frontendfolks.example', subject: 'Undo with reminder', body: 'Hmm' });
    const picker = composer(page).getByRole('button', { name: /^Remind me if no reply/ });
    await chooseOption(page, picker, 'Remind if no reply in 5 days', 'menuitemradio');
    await sendComposer(page);
    await toast(page, /^Sending to /).getByRole('button', { name: 'Undo' }).click();
    await expect(picker).toHaveText('Remind if no reply in 5 days');
    await composer(page).getByRole('button', { name: 'Close', exact: true }).click();
    await page.clock.fastForward(UNDO_WINDOW_MS * 2);
    await goTo(page, 'waiting');
    await expect(entry(page, 'Undo with reminder')).toHaveCount(0);
  });

  test('a new reminder becomes due after its time passes', async ({ page }) => {
    await openClockedDemo(page);
    await goTo(page, 'sent');
    await openEmail(page, 'dinner thursday?');
    await runCommand(page, 'Follow up if no reply');
    await page.clock.fastForward(PAST_THREE_DAYS_MS);
    await goTo(page, 'waiting');
    await expect(entry(page, 'dinner thursday?')).toContainText('Follow-up due');
    if (isDesktop(page)) await expect(navButton(page, 'waiting')).toContainText('2');
  });

  test('following up twice on the same thread keeps one entry', async ({ demoPage: page }) => {
    await goTo(page, 'sent');
    await openEmail(page, 'dinner thursday?');
    await runCommand(page, 'Follow up if no reply');
    await runCommand(page, 'Follow up if no reply');
    await goTo(page, 'waiting');
    await expect(entry(page, 'dinner thursday?')).toHaveCount(1);
  });
});
