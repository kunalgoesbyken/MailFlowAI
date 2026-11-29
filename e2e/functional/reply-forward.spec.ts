import type { Page } from '@playwright/test';
import {
  DEMO_ACCOUNT,
  FIXED_NOW,
  UNDO_WINDOW_MS,
  composer,
  emailRow,
  expect,
  goTo,
  openDemo,
  openEmail,
  sendComposer,
  test,
  toast,
} from '../fixtures';

const footer = (page: Page) => page.locator('#main-content footer');

const openClockedDemo = async (page: Page): Promise<void> => {
  await page.clock.install({ time: FIXED_NOW });
  await openDemo(page);
};

test.describe('reply', () => {
  test('Reply addresses the sender, prefixes Re: once and quotes the message', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await footer(page).getByRole('button', { name: 'Reply', exact: true }).click();
    const dialog = composer(page);
    await expect(dialog.getByPlaceholder('To')).toHaveValue('leo.park@postbox.example');
    await expect(dialog.getByPlaceholder('Subject')).toHaveValue('Re: Saturday hike?');
    await expect(dialog.getByPlaceholder('Write your message')).toHaveValue(/Leo Park wrote:\nyo! weather looks good for Saturday/);
    await expect(dialog.getByPlaceholder('Write your message')).toBeFocused();
  });

  test('replying to a message that already starts with Re: does not stack prefixes', async ({ demoPage: page }) => {
    await openEmail(page, 'Re: Deploy freeze next week?');
    await footer(page).getByRole('button', { name: 'Reply', exact: true }).click();
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Re: Deploy freeze next week?');
  });

  test('Reply on a thread whose last message is mine goes to the other person, not to me', async ({ demoPage: page }) => {
    await goTo(page, 'sent');
    await openEmail(page, 'Re: Invoice #4471 has the wrong VAT number');
    await footer(page).getByRole('button', { name: 'Reply', exact: true }).click();
    await expect(composer(page).getByPlaceholder('To')).not.toHaveValue(DEMO_ACCOUNT);
    await expect(composer(page).getByPlaceholder('To')).toHaveValue('oskar@paperkite.example');
  });

  test('a sent reply joins the original conversation', async ({ page }) => {
    await openClockedDemo(page);
    await openEmail(page, 'Re: Quote for a new ordering site?');
    await expect(page.getByRole('article')).toHaveCount(3);
    await footer(page).getByRole('button', { name: 'Reply', exact: true }).click();
    await composer(page).getByPlaceholder('Write your message').press('Control+Home');
    await composer(page).getByPlaceholder('Write your message').pressSequentially('Roughly four weeks, happy to call Thursday. ');
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await expect(toast(page, 'Demo: not sent.')).toBeVisible();
    await page.locator('#main-content').getByRole('button', { name: 'Back' }).click();
    await openEmail(page, 'Re: Quote for a new ordering site?');
    await expect(page.getByRole('article')).toHaveCount(4);
    await expect(page.getByRole('article').last()).toContainText('Roughly four weeks');
  });

  test('the message Reply button and the footer Reply button open the same draft', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await page.locator('#main-content article').last().getByRole('button', { name: 'Reply', exact: true }).click();
    const fromHeader = await composer(page).getByPlaceholder('To').inputValue();
    await composer(page).getByRole('button', { name: 'Close', exact: true }).click();
    await footer(page).getByRole('button', { name: 'Reply', exact: true }).click();
    await expect(composer(page).getByPlaceholder('To')).toHaveValue(fromHeader);
  });
});

test.describe('forward', () => {
  test('Forward leaves To empty, prefixes Fwd: and carries the original body', async ({ demoPage: page }) => {
    await openEmail(page, 'Two receipts missing for October');
    await footer(page).getByRole('button', { name: 'Forward', exact: true }).click();
    const dialog = composer(page);
    await expect(dialog.getByPlaceholder('To')).toHaveValue('');
    await expect(dialog.getByPlaceholder('Subject')).toHaveValue('Fwd: Two receipts missing for October');
    await expect(dialog.getByPlaceholder('Write your message')).toHaveValue(/Forwarded message:\nFrom: Ruth Abernathy\nSubject: Two receipts missing for October/);
    await expect(dialog.getByPlaceholder('Write your message')).toHaveValue(/Cloudnest Hosting, 24\.00/);
  });

  test('forwarding needs a recipient before it can be sent', async ({ demoPage: page }) => {
    await openEmail(page, 'Two receipts missing for October');
    await footer(page).getByRole('button', { name: 'Forward', exact: true }).click();
    await sendComposer(page);
    await expect(composer(page).getByText('Recipient is required')).toBeVisible();
  });

  test('forwarding the HTML phishing sample does not paste raw markup into the draft', async ({ demoPage: page }) => {
    await page.getByRole('button', { name: /^Load more/ }).click();
    await openEmail(page, 'Phishing sample');
    await footer(page).getByRole('button', { name: 'Forward', exact: true }).click();
    const body = composer(page).getByPlaceholder('Write your message');
    await expect(body).toHaveValue(/Phishing sample\. MailFlow strips/);
    const subject = (await composer(page).getByPlaceholder('Subject').inputValue()).replace(/^Fwd: /, '');
    const forwardedBody = (await body.inputValue()).replace(`Subject: ${subject}`, '');
    expect(forwardedBody).not.toMatch(/<script|onerror=|<iframe/);
  });

  test('opening Reply then Forward replaces the draft instead of mixing them', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await footer(page).getByRole('button', { name: 'Reply', exact: true }).click();
    await composer(page).getByRole('button', { name: 'Close', exact: true }).click();
    await footer(page).getByRole('button', { name: 'Forward', exact: true }).click();
    await expect(composer(page).getByPlaceholder('To')).toHaveValue('');
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Fwd: Saturday hike?');
  });
});

test.describe('reply from the list row', () => {
  test('a reply sent from a thread shows up in Sent with the Re: subject', async ({ page }) => {
    await openClockedDemo(page);
    await openEmail(page, 'Saturday hike?');
    await footer(page).getByRole('button', { name: 'Reply', exact: true }).click();
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'sent');
    await expect(emailRow(page, 'Re: Saturday hike?')).toHaveCount(1);
  });
});
