import type { Page } from '@playwright/test';
import {
  CREDITS_PATH,
  FIXED_NOW,
  UNDO_WINDOW_MS,
  composer,
  expect,
  emailRows,
  goTo,
  isDesktop,
  openDemo,
  openEmail,
  sendComposer,
  sidebar,
  test,
  toast,
} from '../fixtures';

const OSKAR_SUBJECT = 'Re: Invoice #4471 has the wrong VAT number';
const HANNAH_SUBJECT = 'Re: Quote for a new ordering site?';
const THEO_SUBJECT = 'Re: Deploy freeze next week?';
const PRIYA_SUBJECT = 'Feedback on the mockups';
const NEEDS_LABEL = 'MailFlow/Needs reply';
const AWAITING_LABEL = 'MailFlow/Awaiting reply';

const prompt = (page: Page) => page.getByRole('region', { name: 'Reply tracking' });
const needsList = (page: Page) => page.getByRole('region', { name: 'Needs your reply' });
const awaitingList = (page: Page) => page.getByRole('region', { name: 'No reply yet' });
const waitingList = (page: Page) => page.getByRole('region', { name: 'Waiting on reply', exact: true });
const footer = (page: Page) => page.locator('#main-content footer');

const answerSortingPrompt = (page: Page) => page.getByRole('button', { name: 'Not now', exact: true }).click();

const trackReplies = async (page: Page): Promise<void> => {
  await answerSortingPrompt(page);
  await prompt(page).getByRole('button', { name: 'Track replies', exact: true }).click();
};

const openClockedDemo = async (page: Page): Promise<void> => {
  await page.clock.install({ time: FIXED_NOW });
  await openDemo(page);
};

const showInternalLabels = (page: Page) => sidebar(page).getByRole('button', { name: 'Show system and MailFlow labels' }).click();

test.describe('reply tracking prompt', () => {
  test('waits for the AI sorting prompt, then asks once in one short line with the details a click away', async ({ demoPage: page }) => {
    await expect(prompt(page)).toHaveCount(0);
    await answerSortingPrompt(page);
    await expect(prompt(page)).toBeVisible();
    await expect(prompt(page)).toContainText('No AI is used');
    await prompt(page).getByRole('button', { name: 'What it does' }).click();
    const details = page.getByRole('dialog').filter({ hasText: NEEDS_LABEL });
    await expect(details).toContainText(AWAITING_LABEL);
    await expect(details).toContainText('never sends, forwards or deletes mail');
  });

  test('No thanks writes nothing to Gmail and the question never comes back', async ({ demoPage: page, aiCalls }) => {
    await answerSortingPrompt(page);
    await prompt(page).getByRole('button', { name: 'No thanks', exact: true }).click();
    await expect(prompt(page)).toHaveCount(0);
    await goTo(page, 'waiting');
    await expect(needsList(page)).toHaveCount(0);
    await expect(awaitingList(page)).toHaveCount(0);
    if (isDesktop(page)) {
      await showInternalLabels(page);
      await expect(sidebar(page).getByRole('button', { name: NEEDS_LABEL })).toHaveCount(0);
      await expect(sidebar(page).getByRole('button', { name: AWAITING_LABEL })).toHaveCount(0);
    }
    await page.reload();
    await expect(emailRows(page).first()).toBeVisible();
    await expect(prompt(page)).toHaveCount(0);
    expect(aiCalls.filter((call) => call.path.startsWith('/api/ai/') && call.path !== CREDITS_PATH)).toEqual([]);
  });

  test('can be turned on later from Automations and off again', async ({ demoPage: page }) => {
    await answerSortingPrompt(page);
    await prompt(page).getByRole('button', { name: 'No thanks', exact: true }).click();
    await goTo(page, 'automations');
    const card = page.getByRole('region', { name: 'Reply tracking settings' });
    const toggle = card.getByRole('switch', { name: 'Track replies in Gmail' });
    await expect(toggle).not.toBeChecked();
    await toggle.click();
    await expect(toggle).toBeChecked();
    await goTo(page, 'waiting');
    await expect(needsList(page)).toContainText(HANNAH_SUBJECT);
    await goTo(page, 'automations');
    await toggle.click();
    await expect(toggle).not.toBeChecked();
  });
});

test.describe('catch-up labels', () => {
  test.beforeEach(async ({ demoPage: page }) => {
    await trackReplies(page);
    await goTo(page, 'waiting');
  });

  test('direct mail you have not answered is Needs your reply, bulk mail and Cc-only mail are not', async ({ demoPage: page }) => {
    await expect(needsList(page)).toContainText(HANNAH_SUBJECT);
    await expect(needsList(page)).toContainText(THEO_SUBJECT);
    await expect(needsList(page)).toContainText('Can you review PR #214 before Thursday?');
    await expect(needsList(page)).not.toContainText('Field Notes');
    await expect(needsList(page)).not.toContainText('Build #1882');
    await expect(needsList(page)).not.toContainText('Release notes draft for review');
    await expect(needsList(page)).not.toContainText(PRIYA_SUBJECT);
  });

  test('your last message with no answer after three days is No reply yet, and a thread with a reminder is not listed twice', async ({
    demoPage: page,
  }) => {
    await expect(awaitingList(page)).toContainText(PRIYA_SUBJECT);
    await expect(awaitingList(page)).toContainText('To Priya Natarajan');
    await expect(awaitingList(page)).not.toContainText(OSKAR_SUBJECT);
    await expect(awaitingList(page)).not.toContainText(HANNAH_SUBJECT);
    await expect(waitingList(page).getByRole('listitem').filter({ hasText: OSKAR_SUBJECT })).toHaveCount(1);
  });

  test('the catch-up toast says what changed in Gmail and Undo takes the labels back off', async ({ demoPage: page }) => {
    await goTo(page, 'inbox');
    const notice = toast(page, /^Gmail labels updated: \d+ Needs reply, \d+ Awaiting reply/);
    await expect(notice).toBeVisible();
    await notice.getByRole('button', { name: 'Undo' }).click();
    await expect(async () => {
      await goTo(page, 'inbox');
      await goTo(page, 'waiting');
      await expect(needsList(page)).toHaveCount(0, { timeout: 1_000 });
      await expect(awaitingList(page)).toHaveCount(0, { timeout: 1_000 });
    }).toPass();
  });
});

test.describe('labels clear when the conversation moves on', () => {
  test('replying removes the thread from Needs your reply and does not list it as waiting yet', async ({ page }) => {
    await openClockedDemo(page);
    await trackReplies(page);
    await goTo(page, 'waiting');
    await expect(needsList(page)).toContainText(HANNAH_SUBJECT);

    await goTo(page, 'inbox');
    await openEmail(page, HANNAH_SUBJECT);
    await footer(page).getByRole('button', { name: 'Reply', exact: true }).click();
    await composer(page).getByPlaceholder('Write your message').press('Control+Home');
    await composer(page).getByPlaceholder('Write your message').pressSequentially('Roughly four weeks, happy to call Thursday. ');
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await expect(toast(page, 'Demo: not sent.')).toBeVisible();

    await goTo(page, 'waiting');
    await expect(needsList(page)).not.toContainText(HANNAH_SUBJECT);
    await expect(needsList(page)).toContainText(THEO_SUBJECT);
    await expect(awaitingList(page)).not.toContainText(HANNAH_SUBJECT);
  });
});
