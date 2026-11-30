import type { Page } from '@playwright/test';
import {
  FIXED_NOW,
  UNDO_WINDOW_MS,
  composer,
  emailRows,
  expect,
  fillComposer,
  goTo,
  openComposer,
  openDemo,
  openEmail,
  sendComposer,
  test,
  toast,
  xssMarker,
} from '../fixtures';

const MB = 1_000_000;
const fileInput = (page: Page) => composer(page).locator('input[type="file"]');
const chip = (page: Page, name: string | RegExp) => composer(page).locator('span[title]').filter({ hasText: name });

const textFile = (name: string, content = 'hello world!') => ({ name, mimeType: 'text/plain', buffer: Buffer.from(content) });
const blob = (name: string, size: number) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.alloc(size, 1) });

test.describe('attachments', () => {
  test('demo messages carry no attachments and show no paperclip', async ({ demoPage: page }) => {
    await expect(emailRows(page).getByLabel('Has attachments')).toHaveCount(0);
    await openEmail(page, 'Your Cloudnest receipt for November');
    await expect(page.getByRole('region', { name: 'Attachments' })).toHaveCount(0);
  });

  test('an attached file shows its name and size and can be removed', async ({ demoPage: page }) => {
    await openComposer(page);
    await fileInput(page).setInputFiles(textFile('notes.txt'));
    await expect(composer(page)).toContainText('notes.txt');
    await expect(composer(page)).toContainText('12 B');
    await expect(composer(page)).toContainText('12 B of 18.0 MB');
    await composer(page).getByRole('button', { name: 'Remove notes.txt' }).click();
    await expect(composer(page)).not.toContainText('notes.txt');
  });

  test('attaching the same file twice lists it twice and both can be removed independently', async ({ demoPage: page }) => {
    await openComposer(page);
    await fileInput(page).setInputFiles(textFile('dup.txt'));
    await fileInput(page).setInputFiles(textFile('dup.txt'));
    await expect(composer(page).getByRole('button', { name: 'Remove dup.txt' })).toHaveCount(2);
    await composer(page).getByRole('button', { name: 'Remove dup.txt' }).first().click();
    await expect(composer(page).getByRole('button', { name: 'Remove dup.txt' })).toHaveCount(1);
  });

  test('a single file over the 18 MB limit is refused with its name', async ({ demoPage: page }) => {
    await openComposer(page);
    await fileInput(page).setInputFiles(blob('huge.bin', 18 * MB + 1));
    await expect(toast(page, 'Attachments can total 18.0 MB. Left out: huge.bin')).toBeVisible();
    await expect(composer(page).getByRole('button', { name: 'Remove huge.bin' })).toHaveCount(0);
  });

  test('files that only exceed the limit together keep the first and refuse the rest', async ({ demoPage: page }) => {
    await openComposer(page);
    await fileInput(page).setInputFiles([blob('first.bin', 10 * MB), blob('second.bin', 9 * MB)]);
    await expect(toast(page, 'Left out: second.bin')).toBeVisible();
    await expect(composer(page).getByRole('button', { name: 'Remove first.bin' })).toBeVisible();
    await expect(composer(page)).toContainText('10.0 MB of 18.0 MB');
  });

  test('a hostile file name is cleaned and shown as text', async ({ demoPage: page }) => {
    await openComposer(page);
    await fileInput(page).setInputFiles(textFile('../../etc/<img src=x onerror="window.__mfXss=1">.txt'));
    const name = (await chip(page, /\.txt$/).first().getAttribute('title')) ?? '';
    expect(name).not.toContain('/');
    expect(name).not.toContain('..');
    expect(await xssMarker(page)).toBeNull();
  });

  test('an empty file can be attached and is shown as 0 B', async ({ demoPage: page }) => {
    await openComposer(page);
    await fileInput(page).setInputFiles(textFile('empty.txt', ''));
    await expect(composer(page)).toContainText('0 B');
  });

  test('closing the composer clears its attachments', async ({ demoPage: page }) => {
    await openComposer(page);
    await fileInput(page).setInputFiles(textFile('gone.txt'));
    await composer(page).getByRole('button', { name: 'Close', exact: true }).click();
    await openComposer(page);
    await expect(composer(page)).not.toContainText('gone.txt');
  });

  test('Undo send brings the attachments back into the composer', async ({ page }) => {
    await page.clock.install({ time: FIXED_NOW });
    await openDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: 'ruth@abernathybooks.example', subject: 'Receipts', body: 'Attached.' });
    await fileInput(page).setInputFiles(textFile('receipt.txt'));
    await sendComposer(page);
    await toast(page, /^Sending to /).getByRole('button', { name: 'Undo' }).click();
    await expect(composer(page).getByRole('button', { name: 'Remove receipt.txt' })).toBeVisible();
  });

  test('the sent copy keeps the attached file', async ({ page }) => {
    await page.clock.install({ time: FIXED_NOW });
    await openDemo(page);
    await openComposer(page);
    await fillComposer(page, { to: 'ruth@abernathybooks.example', subject: 'October receipts', body: 'Both attached.' });
    await fileInput(page).setInputFiles(textFile('cloudnest-receipt.txt'));
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await goTo(page, 'sent');
    await openEmail(page, 'October receipts');
    const attachments = page.getByRole('region', { name: 'Attachments' });
    await expect(attachments).toContainText('1 attachment');
    await expect(attachments).toContainText('cloudnest-receipt.txt');
  });
});
