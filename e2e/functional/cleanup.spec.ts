import type { Page } from '@playwright/test';
import {
  composer,
  detailHeading,
  emailRow,
  expect,
  goTo,
  mockAi,
  neverRespond,
  test,
  toast,
  xssMarker,
} from '../fixtures';

const OAKLINE = 'deals@oakline.example';
const MOSAIC = 'hello@mosaicroasters.example';
const FIELD_NOTES = 'issue@fieldnotes.example';
const SPOOF = 'alerts@billing-cloudnest.example';
const SPOOFED_NAME = 'billing@cloudnest.example';

const senderBox = (page: Page, email: string) => page.getByRole('checkbox', { name: `Select ${email}` });
const senderRow = (page: Page, email: string) => senderBox(page, email).locator('..');
const senderAction = (page: Page, name: string) => page.getByRole('tabpanel', { name: 'Senders' }).getByRole('button', { name, exact: true });
const planDialog = (page: Page, title: string | RegExp) => page.getByRole('dialog', { name: title });

const scan = async (page: Page): Promise<void> => {
  await goTo(page, 'cleanup');
  await page.getByRole('button', { name: 'Scan inbox' }).click();
  await expect(page.getByRole('button', { name: 'Rescan' })).toBeVisible({ timeout: 15_000 });
};

test.describe('cleanup senders', () => {
  test('before scanning it explains itself and shows no table', async ({ demoPage: page }) => {
    await goTo(page, 'cleanup');
    await expect(page.getByText(/Scan your latest inbox emails to see who sends the most/)).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Search senders' })).toHaveCount(0);
  });

  test('a scan groups mail per sender with correct counts', async ({ demoPage: page }) => {
    await scan(page);
    await expect(senderRow(page, OAKLINE).getByTitle('Emails in the scanned range')).toHaveText('3');
    await expect(senderRow(page, OAKLINE).getByTitle('Unread')).toHaveText('1');
    await expect(senderRow(page, FIELD_NOTES).getByTitle('Emails in the scanned range')).toHaveText('3');
    await expect(senderRow(page, FIELD_NOTES).getByTitle('Unread')).toHaveText('0');
    await expect(senderRow(page, OAKLINE).getByRole('button', { name: 'Unsubscribe' })).toBeVisible();
    await expect(senderRow(page, MOSAIC).getByRole('button', { name: 'Email to unsubscribe' })).toBeVisible();
  });

  test('a spoofed display name is listed under its real address', async ({ demoPage: page }) => {
    await scan(page);
    const spoof = senderRow(page, SPOOF);
    await expect(spoof).toContainText(SPOOF);
    await expect(spoof).not.toContainText(SPOOFED_NAME);
    await expect(spoof.getByTitle('Emails in the scanned range')).toHaveText('1');
    await expect(senderRow(page, SPOOFED_NAME).getByTitle('Emails in the scanned range')).toHaveText('2');
  });

  test('sender search filters and reports when nothing matches', async ({ demoPage: page }) => {
    await scan(page);
    const search = page.getByRole('textbox', { name: 'Search senders' });
    await search.fill('OAKLINE');
    await expect(senderBox(page, OAKLINE)).toBeVisible();
    await expect(senderBox(page, MOSAIC)).toHaveCount(0);
    await search.fill('<script>window.__mfXss=1</script>');
    await expect(page.getByText('No senders match.')).toBeVisible();
    expect(await xssMarker(page)).toBeNull();
  });

  test('one-click unsubscribe marks the sender and offers to clear the rest', async ({ demoPage: page }) => {
    await scan(page);
    await senderRow(page, OAKLINE).getByRole('button', { name: 'Unsubscribe' }).click();
    await expect(toast(page, 'Unsubscribe request sent to Oakline Outfitters')).toBeVisible();
    const followUp = planDialog(page, 'Unsubscribe request sent to Oakline Outfitters');
    await expect(followUp).toContainText('3 messages from this sender are still in your inbox.');
    await followUp.getByRole('button', { name: 'Keep them' }).click();
    await expect(followUp).toBeHidden();
    await expect(senderRow(page, OAKLINE)).toContainText('Request sent');
  });

  test('archiving a sender from cleanup also removes their mail from the inbox view', async ({ demoPage: page }) => {
    await scan(page);
    await senderBox(page, OAKLINE).check();
    await page.getByRole('button', { name: 'Archive' }).click();
    const plan = planDialog(page, 'Archive 3 messages?');
    await expect(plan).toContainText('3 messages from 1 sender in the scanned range.');
    await plan.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(toast(page, 'Archived 3 messages')).toBeVisible();
    await expect(senderBox(page, OAKLINE)).toHaveCount(0);
    await goTo(page, 'inbox');
    await expect(emailRow(page, '48 hours only: 30% off rain shells')).toHaveCount(0);
    await expect(emailRow(page, 'New in: the Ridgeline daypack')).toHaveCount(0);
  });

  test('Undo after a cleanup archive brings the sender back', async ({ demoPage: page }) => {
    await scan(page);
    await senderBox(page, OAKLINE).check();
    await page.getByRole('button', { name: 'Archive' }).click();
    await planDialog(page, 'Archive 3 messages?').getByRole('button', { name: 'Archive', exact: true }).click();
    await toast(page, 'Archived 3 messages').getByRole('button', { name: 'Undo' }).click();
    await expect(senderBox(page, OAKLINE)).toBeVisible();
    await expect(senderRow(page, OAKLINE).getByTitle('Emails in the scanned range')).toHaveText('3');
  });

  test('Cancel on the trash plan changes nothing', async ({ demoPage: page }) => {
    await scan(page);
    await senderBox(page, OAKLINE).check();
    await senderAction(page, 'Trash').click();
    const plan = planDialog(page, 'Move to trash 3 messages?');
    await expect(plan).toContainText('Messages go to Trash, not permanent delete.');
    await plan.getByRole('button', { name: 'Cancel' }).click();
    await expect(senderRow(page, OAKLINE).getByTitle('Emails in the scanned range')).toHaveText('3');
  });

  test('mark read on a sender with nothing unread says there is nothing to change', async ({ demoPage: page }) => {
    await scan(page);
    await senderBox(page, FIELD_NOTES).check();
    await page.getByRole('button', { name: 'Mark read' }).click();
    await expect(toast(page, 'Nothing to change for that selection')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('a mailto unsubscribe opens a prefilled email instead of sending anything', async ({ demoPage: page }) => {
    await scan(page);
    await senderRow(page, MOSAIC).getByRole('button', { name: 'Email to unsubscribe' }).click();
    await expect(toast(page, 'Review the unsubscribe email and send it')).toBeVisible();
    await expect(composer(page).getByPlaceholder('To')).toHaveValue('leave@mosaicroasters.example');
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('unsubscribe');
    await expect(senderRow(page, MOSAIC)).not.toContainText('Request sent');
  });

  test('bulk unsubscribe skips senders without one-click support and says so', async ({ demoPage: page }) => {
    await scan(page);
    await senderBox(page, OAKLINE).check();
    await senderBox(page, MOSAIC).check();
    await page.getByRole('button', { name: 'Unsubscribe' }).first().click();
    const plan = planDialog(page, 'Unsubscribe from 1 sender?');
    await expect(plan).toContainText('1 selected sender without one-click support will be skipped.');
    await plan.getByRole('button', { name: 'Unsubscribe', exact: true }).click();
    await expect(toast(page, 'Unsubscribe request sent to 1 sender')).toBeVisible();
    await expect(senderRow(page, OAKLINE)).toContainText('Request sent');
    await expect(senderRow(page, MOSAIC)).not.toContainText('Request sent');
  });

  test('bulk unsubscribe with only mailto senders explains why nothing happens', async ({ demoPage: page }) => {
    await scan(page);
    await senderBox(page, MOSAIC).check();
    await page.getByRole('button', { name: 'Unsubscribe' }).first().click();
    await expect(toast(page, /None of the selected senders support one-click unsubscribe/)).toBeVisible();
  });

  test('select all then a filter keeps the hidden senders out of the action', async ({ demoPage: page }) => {
    await scan(page);
    await page.getByRole('checkbox', { name: 'Select all', exact: true }).check();
    await page.getByRole('textbox', { name: 'Search senders' }).fill('oakline');
    await page.getByRole('button', { name: 'Archive' }).click();
    await expect(planDialog(page, 'Archive 3 messages?')).toContainText('from 1 sender');
  });

  test('a rescan resets selections and unsubscribed marks are kept for the session', async ({ demoPage: page }) => {
    await scan(page);
    await senderRow(page, OAKLINE).getByRole('button', { name: 'Unsubscribe' }).click();
    await planDialog(page, 'Unsubscribe request sent to Oakline Outfitters').getByRole('button', { name: 'Keep them' }).click();
    await senderBox(page, FIELD_NOTES).check();
    await page.getByRole('button', { name: 'Rescan' }).click();
    await expect(senderBox(page, FIELD_NOTES)).not.toBeChecked();
    await expect(senderRow(page, OAKLINE)).toContainText('Request sent');
  });
});

test.describe('cold email', () => {
  test('finds the cold outreach and labels it without touching real conversations', async ({ demoPage: page }) => {
    await scan(page);
    await page.getByRole('tab', { name: 'Cold email' }).click();
    await page.getByRole('button', { name: 'Find cold emails' }).click();
    await expect(page.getByText('Re: quick question about your website')).toBeVisible();
    await expect(page.getByText('Quote for a new ordering site?', { exact: false })).toHaveCount(0);
    await page.getByRole('button', { name: /^Select likely cold/ }).click();
    await page.getByRole('button', { name: /^Label \d+ as cold$/ }).click();
    const plan = planDialog(page, /^Label \d+ emails? as cold\?$/);
    await expect(plan).toContainText('They stay in your inbox.');
    await plan.getByRole('button', { name: 'Label', exact: true }).click();
    await expect(toast(page, /^Labelled \d+ messages?/)).toBeVisible();
    await expect(page.getByText('Re: quick question about your website')).toHaveCount(0);
  });

  test('Label as cold is disabled until something is selected', async ({ demoPage: page }) => {
    await scan(page);
    await page.getByRole('tab', { name: 'Cold email' }).click();
    await page.getByRole('button', { name: 'Find cold emails' }).click();
    await expect(page.getByRole('button', { name: /^Label\s+as cold$/ })).toBeDisabled();
  });

  test('an AI failure while checking unsure mail is reported and the list stays usable', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/cold', (route) => route.fulfill({ status: 429, json: { error: 'Slow down, too many requests' } }));
    await scan(page);
    await page.getByRole('tab', { name: 'Cold email' }).click();
    await page.getByRole('button', { name: 'Find cold emails' }).click();
    const ask = page.getByRole('button', { name: /^Ask AI about \d+ unsure/ });
    test.skip((await ask.count()) === 0, 'demo data produced no borderline mail');
    await ask.click();
    await expect(toast(page, 'Too many AI requests. Wait a moment and try again.')).toBeVisible();
    await expect(ask).toBeEnabled();
  });

  test('a busy AI is reported as busy when checking unsure mail', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/cold', (route) => route.fulfill({ status: 429, json: { error: 'ai_busy' } }));
    await scan(page);
    await page.getByRole('tab', { name: 'Cold email' }).click();
    await page.getByRole('button', { name: 'Find cold emails' }).click();
    const ask = page.getByRole('button', { name: /^Ask AI about \d+ unsure/ });
    test.skip((await ask.count()) === 0, 'demo data produced no borderline mail');
    await ask.click();
    await expect(toast(page, 'AI is busy, try again in a minute.')).toBeVisible();
    await expect(ask).toBeEnabled();
  });

  test('AI verdicts only apply to the ids that were sent, never to injected ids', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/cold', async (route, call) => {
      const items = (call.body as { items: { id: string }[] }).items;
      await route.fulfill({
        json: { verdicts: [...items.map((item) => ({ id: item.id, cold: false, reason: 'Known contact' })), { id: 'demo-hannah-2', cold: true, reason: 'Injected' }] },
      });
    });
    await scan(page);
    await page.getByRole('tab', { name: 'Cold email' }).click();
    await page.getByRole('button', { name: 'Find cold emails' }).click();
    const ask = page.getByRole('button', { name: /^Ask AI about \d+ unsure/ });
    test.skip((await ask.count()) === 0, 'demo data produced no borderline mail');
    await ask.click();
    await expect(ask).toHaveCount(0);
    await expect(page.getByText('Injected')).toHaveCount(0);
  });
});

test.describe('digest', () => {
  const DIGEST = {
    overview: 'Two things need you today. <img src=x onerror="window.__mfXss=1">',
    needsReply: [
      { id: 'demo-hannah-2', action: 'Send Hannah a price and timeline' },
      { id: 'not-a-real-id', action: 'This row must not render' },
    ],
    highlights: [{ id: 'demo-building', summary: 'Water is off Thursday morning' }],
  };

  test('shows the overview, only real messages, and opens a message from the list', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/digest', (route) => route.fulfill({ json: DIGEST }));
    await page.getByRole('button', { name: /^Digest/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Your digest' });
    await expect(dialog).toContainText('Two things need you today. <img src=x onerror="window.__mfXss=1">');
    await expect(dialog.getByText('Needs your reply')).toBeVisible();
    await expect(dialog.getByText('This row must not render')).toHaveCount(0);
    await expect(dialog.getByText('Water is off Thursday morning')).toBeVisible();
    expect(await xssMarker(page)).toBeNull();
    const sent = aiCalls.find((call) => call.path === '/api/ai/digest');
    expect((sent?.body as { emails: unknown[] }).emails.length).toBeGreaterThan(0);
    await dialog.getByRole('button', { name: /Send Hannah a price and timeline/ }).click();
    await expect(dialog).toBeHidden();
    await expect(detailHeading(page, 'Re: Quote for a new ordering site?')).toBeVisible();
  });

  test('a failed digest shows the error and Refresh retries', async ({ demoPage: page, aiCalls }) => {
    let attempts = 0;
    await mockAi(page, aiCalls, '/api/ai/digest', async (route) => {
      attempts += 1;
      if (attempts === 1) await route.fulfill({ status: 500, json: { error: 'AI request failed' } });
      else await route.fulfill({ json: DIGEST });
    });
    await page.getByRole('button', { name: /^Digest/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Your digest' });
    await expect(dialog.getByText('AI is not available right now. Try again later.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Refresh' }).click();
    await expect(dialog.getByText('Water is off Thursday morning')).toBeVisible();
    expect(attempts).toBe(2);
  });

  test('a hung digest shows progress and closing the dialog does not break the inbox', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/digest', () => neverRespond());
    await page.getByRole('button', { name: /^Digest/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Your digest' });
    await expect(dialog.getByRole('status')).toContainText('Reading your inbox');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
  });

  test('malformed digest JSON is reported instead of rendering a broken dialog', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/digest', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"overview":' }));
    await page.getByRole('button', { name: /^Digest/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Your digest' });
    await expect(dialog.getByRole('button', { name: 'Refresh' })).toBeVisible();
    await expect(dialog.getByText('Nothing new, and nothing waiting on a reply.')).toHaveCount(0);
  });
});
