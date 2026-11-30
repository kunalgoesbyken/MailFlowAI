import type { Page } from '@playwright/test';
import {
  FIXED_NOW,
  SEND_SETTLE_TIMEOUT,
  UNDO_WINDOW_MS,
  composer,
  detailHeading,
  emailRow,
  expect,
  fillComposer,
  goTo,
  openComposer,
  openDemo,
  openEmail,
  openPalette,
  paletteInput,
  paletteOption,
  sendComposer,
  test,
  toast,
  xssMarker,
} from '../fixtures';

const RECIPIENT = 'hannah@kestrelfinch.example';
const DEMO_SENT_TOAST = 'Demo: not sent. A copy is in your Sent folder.';

const sendingToast = (page: Page) => toast(page, /^Sending to /);

const openClockedDemo = async (page: Page): Promise<void> => {
  await page.clock.install({ time: FIXED_NOW });
  await openDemo(page);
};

const sentRows = async (page: Page, subject: string) => {
  await goTo(page, 'sent');
  return emailRow(page, subject);
};

test.describe('compose validation', () => {
  test('an empty form shows both required errors and queues nothing', async ({ demoPage: page }) => {
    await openComposer(page);
    await sendComposer(page);
    await expect(composer(page).getByText('Recipient is required')).toBeVisible();
    await expect(composer(page).getByText('Subject is required')).toBeVisible();
    await expect(sendingToast(page)).toHaveCount(0);
  });

  for (const address of ['not-an-email', 'jordan@', '@kestrelfinch.example', 'two words@kestrelfinch.example', 'a@b@c.example']) {
    test(`rejects the malformed address "${address}"`, async ({ demoPage: page }) => {
      await openComposer(page);
      await fillComposer(page, { to: address, subject: 'Hello', body: 'Body' });
      await sendComposer(page);
      await expect(composer(page).getByText(/Enter valid email addresses|Recipient is required/)).toBeVisible();
      await expect(sendingToast(page)).toHaveCount(0);
    });
  }

  test('a whitespace-only recipient and subject are rejected', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: '    ', subject: '   ', body: 'Body' });
    await sendComposer(page);
    await expect(composer(page).getByText(/Enter valid email addresses|Recipient is required/)).toBeVisible();
    await expect(composer(page).getByText('Subject is required')).toBeVisible();
    await expect(sendingToast(page)).toHaveCount(0);
  });

  test('a comma separated list of two recipients can be sent', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: `${RECIPIENT}, theo@fernhollow.example`, subject: 'Two people', body: 'Hi both' });
    await sendComposer(page);
    await expect(composer(page)).toBeHidden();
    await expect(sendingToast(page)).toBeVisible();
  });

  test('a pasted list of 1000 recipients is handled without freezing the form', async ({ demoPage: page }) => {
    const many = Array.from({ length: 1000 }, (_, index) => `person${index}@bulk.example`).join(', ');
    await openComposer(page);
    await fillComposer(page, { to: many, subject: 'Bulk', body: 'Hello' });
    await sendComposer(page);
    await expect(composer(page).getByText('Enter valid email addresses, separated by commas').or(sendingToast(page)).first()).toBeVisible();
  });

  test('an invalid Cc or Bcc address blocks sending', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Cc check', body: 'Hi', cc: 'nope', bcc: 'also nope' });
    await sendComposer(page);
    await expect(composer(page).getByText('Enter valid email addresses, separated by commas')).toHaveCount(2);
    await expect(sendingToast(page)).toHaveCount(0);
  });

  test('a body over 50,000 characters shows the counter and is refused', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Long', body: 'x'.repeat(50_001) });
    await expect(composer(page).getByText('50,001 / 50,000')).toBeVisible();
    await sendComposer(page);
    await expect(composer(page).getByText('Message is too long')).toBeVisible();
    await expect(sendingToast(page)).toHaveCount(0);
  });
});

test.describe('send with undo window', () => {
  test('a sent message is held for 10 seconds, then lands in Sent once', async ({ demoPage: page }) => {
    const subject = 'Quote for the ordering site';
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject, body: 'Around 4 weeks of work.' });
    await sendComposer(page);
    await expect(composer(page)).toBeHidden();
    await expect(sendingToast(page)).toContainText(`Sending to ${RECIPIENT}...`);
    await expect(await sentRows(page, subject)).toHaveCount(0);
    await expect(toast(page, DEMO_SENT_TOAST)).toBeVisible({ timeout: SEND_SETTLE_TIMEOUT });
    await expect(emailRow(page, subject)).toHaveCount(1);
    await openEmail(page, subject);
    await expect(page.getByRole('article').last()).toContainText(`to ${RECIPIENT}`);
    await expect(page.getByRole('article').last()).toContainText('Around 4 weeks of work.');
  });

  test('Ctrl+Enter sends from inside the body', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Keyboard send', body: 'Sent with the keyboard' });
    await composer(page).getByPlaceholder('Write your message').press('Control+Enter');
    await expect(sendingToast(page)).toBeVisible();
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await expect(toast(page, DEMO_SENT_TOAST)).toBeVisible();
    await expect(await sentRows(page, 'Keyboard send')).toHaveCount(1);
  });

  test('Undo restores every field and nothing is sent after the window passes', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, cc: 'theo@fernhollow.example', subject: 'Second thoughts', body: 'Maybe not.' });
    await sendComposer(page);
    await sendingToast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(toast(page, 'Send cancelled. Your message is back in the composer.')).toBeVisible();
    const dialog = composer(page);
    await expect(dialog.getByPlaceholder('To')).toHaveValue(RECIPIENT);
    await expect(dialog.getByPlaceholder('Cc')).toHaveValue('theo@fernhollow.example');
    await expect(dialog.getByPlaceholder('Subject')).toHaveValue('Second thoughts');
    await expect(dialog.getByPlaceholder('Write your message')).toHaveValue('Maybe not.');
    await page.clock.fastForward(UNDO_WINDOW_MS * 2);
    await expect(toast(page, DEMO_SENT_TOAST)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(await sentRows(page, 'Second thoughts')).toHaveCount(0);
  });

  test('Undo still works 100 ms before the window closes', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Boundary undo', body: 'Close call' });
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1_000));
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS - 100);
    await sendingToast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Boundary undo');
    await page.clock.resume();
    await page.clock.fastForward(UNDO_WINDOW_MS);
    await composer(page).getByRole('button', { name: 'Close', exact: true }).click();
    await expect(await sentRows(page, 'Boundary undo')).toHaveCount(0);
  });

  test('after the window closes the Undo control is gone and the message is in Sent', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Too late to undo', body: 'Gone' });
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 500);
    await expect(sendingToast(page)).toHaveCount(0);
    await expect(composer(page)).toBeHidden();
    await expect(await sentRows(page, 'Too late to undo')).toHaveCount(1);
  });

  test('double-clicking Send queues exactly one message', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Only once please', body: 'One copy' });
    await composer(page).getByRole('button', { name: 'Send', exact: true }).dblclick();
    await expect(sendingToast(page)).toHaveCount(1);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await expect(await sentRows(page, 'Only once please')).toHaveCount(1);
  });

  test('opening the command palette during the undo window does not cancel the send', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Palette during send', body: 'Still going' });
    await sendComposer(page);
    await openPalette(page);
    await paletteInput(page).fill('Go to Sent');
    await paletteOption(page, 'Go to Sent').first().click();
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await expect(toast(page, DEMO_SENT_TOAST)).toBeVisible();
    await expect(emailRow(page, 'Palette during send')).toHaveCount(1);
  });

  test('reloading during the undo window warns before the message is lost', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Reload mid send', body: 'Wait' });
    await sendComposer(page);
    await expect(sendingToast(page)).toBeVisible();
    const dialogTypes: string[] = [];
    page.on('dialog', (dialog) => {
      dialogTypes.push(dialog.type());
      void dialog.accept();
    });
    await page.reload();
    expect(dialogTypes).toContain('beforeunload');
  });

  test('closing the tab during the undo window asks for confirmation', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Close mid send', body: 'Wait' });
    await sendComposer(page);
    await expect(sendingToast(page)).toBeVisible();
    const dialog = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const shown = await dialog;
    expect(shown.type()).toBe('beforeunload');
    await shown.dismiss();
  });
});

test.describe('cancel and drafts', () => {
  test('closing the composer never sends', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Never send me', body: 'Nope' });
    await composer(page).getByRole('button', { name: 'Close', exact: true }).click();
    await page.clock.fastForward(UNDO_WINDOW_MS * 2);
    await expect(sendingToast(page)).toHaveCount(0);
    await expect(await sentRows(page, 'Never send me')).toHaveCount(0);
  });

  test('Escape inside the composer closes it without sending', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Escape hatch', body: 'Bye' });
    await composer(page).getByPlaceholder('Subject').press('Escape');
    await expect(composer(page)).toBeHidden();
    await expect(sendingToast(page)).toHaveCount(0);
  });

  test('closing the composer keeps the unsent text as a draft for next time', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Half written', body: 'I was in the middle of' });
    await composer(page).getByRole('button', { name: 'Close', exact: true }).click();
    await openComposer(page);
    await expect(composer(page).getByPlaceholder('Write your message')).toHaveValue('I was in the middle of');
  });
});

test.describe('hostile and unusual input', () => {
  test('emoji, right-to-left, CJK and zero-width characters survive the round trip', async ({ page }) => {
    const subject = 'Grüße 👋🏽 مرحبا 你好 zero​width';
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject, body: 'שלום עולם\n日本語のテキスト' });
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'sent');
    await emailRow(page, 'Grüße').first().click();
    await expect(detailHeading(page, 'Grüße')).toHaveText(subject);
    await expect(page.getByRole('article').last()).toContainText('日本語のテキスト');
  });

  test('a 10,000 character subject is stored and shown in full', async ({ page }) => {
    const subject = `Long ${'s'.repeat(9_995)}`;
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject, body: 'Short body' });
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'sent');
    await emailRow(page, 'Long sss').first().click();
    await expect(detailHeading(page, /^Long s+$/)).toHaveText(subject);
  });

  test('HTML in the subject and body is shown as text and never runs', async ({ page }) => {
    const subject = '<img src=x onerror="window.__mfXss=1"><script>window.__mfXss=2</script>';
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject, body: '<b>bold?</b><iframe src="javascript:window.__mfXss=3"></iframe>' });
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'sent');
    await expect(emailRow(page, '<script>window.__mfXss=2</script>')).toHaveCount(1);
    await emailRow(page, '<script>').first().click();
    await expect(detailHeading(page, subject)).toBeVisible();
    await expect(page.getByRole('article').last()).toContainText('<b>bold?</b>');
    await expect(page.locator('#main-content article iframe')).toHaveCount(0);
    expect(await xssMarker(page)).toBeNull();
  });

  test('a mixed-case address is accepted and kept as typed', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: 'Hannah@KestrelFinch.Example', subject: 'Case check', body: 'Hi' });
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'sent');
    await openEmail(page, 'Case check');
    await expect(page.getByRole('article').last()).toContainText('to Hannah@KestrelFinch.Example');
  });

  test('the same recipient typed twice in different case is sent to once', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: 'Hannah@KestrelFinch.example; hannah@kestrelfinch.example', subject: 'Dedupe check', body: 'Hi' });
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'sent');
    await openEmail(page, 'Dedupe check');
    const text = ((await page.getByRole('article').last().textContent()) ?? '').toLowerCase();
    expect(text.split('hannah@kestrelfinch.example').length - 1).toBe(1);
  });

  test('a display name that looks like another address never hides the real recipient', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: '"ceo@kestrelfinch.example" <attacker@evil.example>', subject: 'Spoofed recipient', body: 'Hi' });
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'sent');
    await openEmail(page, 'Spoofed recipient');
    await expect(page.getByRole('article').last()).toContainText('attacker@evil.example');
  });

  test('Cc recipients are shown on the sent copy', async ({ page }) => {
    await openClockedDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, cc: 'theo@fernhollow.example', bcc: 'ruth@abernathybooks.example', subject: 'With copies', body: 'Hi' });
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'sent');
    await openEmail(page, 'With copies');
    const card = page.getByRole('article').last();
    await expect(card).toContainText('cc theo@fernhollow.example');
    await expect(card).not.toContainText('ruth@abernathybooks.example');
  });
});
