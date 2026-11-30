import { readFileSync } from 'node:fs';
import type { Page, Route } from '@playwright/test';
import { openLiveMailbox, type MockMailbox } from '../layout/helpers';
import { DEMO_ACCOUNT, expect, goTo, mockAi, openDemo, runCommand, test, toast, type AiCall } from '../fixtures';

const LIVE_ACCOUNT = 'sync-tester@example.test';
const SYNC_LABEL = 'MailFlow/Sync';
const SYNC_LABEL_ID = 'Label_sync';
const SNOOZE_LABEL_ID = 'Label_snooze';
const KNOWN_SNOOZE = 'Booking confirmation from the old device';
const UNKNOWN_SNOOZE = 'Left under Snoozed with no record';
const WRITE_WAIT = '01:10';
const DAY_MS = 24 * 60 * 60 * 1000;
const PERSIST_SPY = () => {
  const calls: number[] = [];
  Object.assign(window, { __persistCalls: calls });
  Object.defineProperty(navigator, 'storage', {
    configurable: true,
    value: { persist: () => Promise.resolve(calls.push(Date.now()) > 0), persisted: () => Promise.resolve(false) },
  });
};

const syncDialog = (page: Page) => page.getByRole('dialog', { name: 'Sync and backup' });
const snippetsDialog = (page: Page) => page.getByRole('dialog', { name: 'Snippets' });
const savedSnippets = (page: Page) => snippetsDialog(page).getByRole('list', { name: 'Saved snippets' });
const rulesList = (page: Page) => page.getByRole('region', { name: 'Rules' });
const persistCalls = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { __persistCalls?: number[] }).__persistCalls?.length ?? 0);

const openSync = async (page: Page): Promise<void> => {
  await runCommand(page, 'Settings: Sync and backup');
  await expect(syncDialog(page)).toBeVisible();
};

const addSnippet = async (page: Page, trigger: string, body: string): Promise<void> => {
  await runCommand(page, 'Settings: Snippets');
  await snippetsDialog(page).getByLabel('Trigger').fill(trigger);
  await snippetsDialog(page).getByLabel('Text to insert').fill(body);
  await snippetsDialog(page).getByRole('button', { name: 'Add snippet' }).click();
  await expect(savedSnippets(page)).toContainText(trigger.startsWith(';') ? trigger : `;${trigger}`);
};

const syncAndWait = async (page: Page): Promise<void> => {
  await syncDialog(page).getByRole('button', { name: 'Sync now' }).click();
  await expect(syncDialog(page).getByRole('status')).toContainText('Last synced');
};

const importFile = async (page: Page, file: { name: string; buffer: Buffer } | string): Promise<void> => {
  const input = syncDialog(page).getByLabel('Settings file');
  if (typeof file === 'string') await input.setInputFiles(file);
  else await input.setInputFiles({ name: file.name, mimeType: 'application/json', buffer: file.buffer });
};

const settingsFile = (account: string, sections: Record<string, unknown>) =>
  ({ name: 'settings.json', buffer: Buffer.from(JSON.stringify({ version: 1, account, updatedAt: Date.now(), sections })) });

test.describe('export and import', () => {
  test('an exported file brings a deleted snippet back and carries no tokens', async ({ demoPage: page }) => {
    await addSnippet(page, 'sig', 'Best, Jordan');
    await page.keyboard.press('Escape');
    await openSync(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      syncDialog(page).getByRole('button', { name: 'Export settings' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^mailflow-settings-\d{4}-\d{2}-\d{2}\.json$/);
    const path = await download.path();
    const exported = JSON.parse(readFileSync(path, 'utf8'));
    expect(exported.version).toBe(1);
    expect(exported.account).toBe(DEMO_ACCOUNT);
    expect(exported.sections.snippets).toEqual([expect.objectContaining({ trigger: ';sig', body: 'Best, Jordan' })]);
    expect(JSON.stringify(exported)).not.toMatch(/token/i);
    await page.keyboard.press('Escape');

    await runCommand(page, 'Settings: Snippets');
    await savedSnippets(page).getByRole('button', { name: 'Delete ;sig' }).click();
    await expect(savedSnippets(page)).toContainText('No snippets yet.');
    await page.keyboard.press('Escape');

    await openSync(page);
    await importFile(page, path);
    await expect(toast(page, 'Settings imported')).toBeVisible();
    await page.keyboard.press('Escape');
    await runCommand(page, 'Settings: Snippets');
    await expect(savedSnippets(page)).toContainText(';sig');
  });

  test('importing keeps what is already here and adds what the file has', async ({ demoPage: page }) => {
    await addSnippet(page, 'keep', 'Stays');
    await page.keyboard.press('Escape');
    await openSync(page);
    await importFile(page, settingsFile(DEMO_ACCOUNT, { snippets: [{ id: 'from-file', trigger: ';added', body: 'From the file' }] }));
    await expect(toast(page, 'Settings imported')).toBeVisible();
    await page.keyboard.press('Escape');
    await runCommand(page, 'Settings: Snippets');
    await expect(savedSnippets(page).getByRole('listitem')).toHaveCount(2);
    await expect(savedSnippets(page)).toContainText(';keep');
    await expect(savedSnippets(page)).toContainText(';added');
  });

  for (const [name, content] of [
    ['notes.json', '{"hello":"world"}'],
    ['broken.json', 'not json at all'],
  ] as const) {
    test(`${name} is refused as a settings file`, async ({ demoPage: page }) => {
      await openSync(page);
      await importFile(page, { name, buffer: Buffer.from(content) });
      await expect(toast(page, 'This is not a MailFlowAI settings file')).toBeVisible();
    });
  }

  test('a file made by another account is refused', async ({ demoPage: page }) => {
    await openSync(page);
    await importFile(page, settingsFile('someone.else@example.com', { snippets: [{ id: 'x', trigger: ';x', body: 'x' }] }));
    await expect(toast(page, 'This file belongs to someone.else@example.com')).toBeVisible();
  });

  test('a file from a newer version is refused', async ({ demoPage: page }) => {
    await openSync(page);
    await importFile(page, { name: 'future.json', buffer: Buffer.from(JSON.stringify({ version: 99, account: DEMO_ACCOUNT, updatedAt: 1, sections: {} })) });
    await expect(toast(page, 'This file was made by a newer version of MailFlowAI')).toBeVisible();
  });
});

test.describe('sync through Gmail in the demo', () => {
  const RULE = { name: 'Star hikes', match: 'all', conditions: [{ field: 'subject', value: 'hike' }], actions: [{ type: 'star' }] };

  const saveRule = async (page: Page, calls: AiCall[]): Promise<void> => {
    await mockAi(page, calls, '/api/ai/rule', (route: Route) => route.fulfill({ json: { rule: RULE } }));
    await goTo(page, 'automations');
    await page.getByRole('region', { name: 'New rule' }).getByLabel('Describe a rule in your own words').fill('star hikes');
    await page.getByRole('region', { name: 'New rule' }).getByRole('button', { name: 'Create rule' }).click();
    await page.getByRole('region', { name: 'New rule' }).getByRole('button', { name: 'Save and turn on' }).click();
    await expect(rulesList(page).getByRole('listitem').filter({ hasText: RULE.name })).toBeVisible();
  };

  const wipeBrowserStorage = (page: Page, alsoLocalStorage: boolean): Promise<void> =>
    page.evaluate(async (clearLocal) => {
      const databases = await indexedDB.databases();
      await Promise.all(
        databases.map(
          ({ name }) =>
            new Promise<void>((resolve) => {
              const request = indexedDB.deleteDatabase(name ?? '');
              request.onsuccess = () => resolve();
              request.onerror = () => resolve();
            })
        )
      );
      if (clearLocal) localStorage.clear();
    }, alsoLocalStorage);

  test('rules and snippets come back from the Gmail copy after IndexedDB and localStorage are cleared', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls);
    await addSnippet(page, 'thanks', 'Thanks so much');
    await page.keyboard.press('Escape');
    await openSync(page);
    await syncAndWait(page);
    await page.keyboard.press('Escape');

    await wipeBrowserStorage(page, true);
    await goTo(page, 'inbox');
    await goTo(page, 'automations');
    await expect(rulesList(page)).toContainText('No rules yet.');

    await openSync(page);
    await syncAndWait(page);
    await page.keyboard.press('Escape');
    await expect(rulesList(page).getByRole('listitem').filter({ hasText: RULE.name })).toBeVisible();
    await runCommand(page, 'Settings: Snippets');
    await expect(savedSnippets(page)).toContainText(';thanks');
  });

  test('losing only IndexedDB restores the rules and does not overwrite the Gmail copy with an empty state', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls);
    await openSync(page);
    await syncAndWait(page);
    await page.keyboard.press('Escape');

    await wipeBrowserStorage(page, false);
    await goTo(page, 'inbox');
    await goTo(page, 'automations');
    await expect(rulesList(page)).toContainText('No rules yet.');

    await openSync(page);
    await syncAndWait(page);
    await page.keyboard.press('Escape');
    await expect(rulesList(page).getByRole('listitem').filter({ hasText: RULE.name })).toBeVisible();
  });

  test('the settings message never shows up in All Mail, search or the label list', async ({ demoPage: page }) => {
    await addSnippet(page, 'quiet', 'Hidden backup');
    await page.keyboard.press('Escape');
    await openSync(page);
    await syncAndWait(page);
    await page.keyboard.press('Escape');
    await goTo(page, 'all');
    await expect(page.locator('#main-content').getByText('settings backup')).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: 'Mailboxes' }).getByText(SYNC_LABEL)).toHaveCount(0);
  });
});

test.describe('persistent storage', () => {
  test('the demo never asks the browser to keep its storage', async ({ page }) => {
    await page.addInitScript(PERSIST_SPY);
    await openDemo(page);
    await runCommand(page, 'Settings: Sync and backup');
    await syncAndWait(page);
    expect(await persistCalls(page)).toBe(0);
  });

  test('a real sign-in asks once', async ({ page }) => {
    await page.addInitScript(PERSIST_SPY);
    await openLiveMailbox(page, liveMailbox([]));
    await expect.poll(() => persistCalls(page)).toBe(1);
    await openSync(page);
    await syncAndWait(page);
    expect(await persistCalls(page)).toBe(1);
  });
});

const liveMailbox = (extra: MockMailbox['messages'], withSyncLabel = true): MockMailbox => ({
  account: LIVE_ACCOUNT,
  labels: [
    ...(withSyncLabel ? [{ id: SYNC_LABEL_ID, name: SYNC_LABEL, type: 'user' as const }] : []),
    { id: SNOOZE_LABEL_ID, name: 'MailFlow/Snoozed', type: 'user' },
  ],
  messages: [{ id: 'inbox-1', from: 'Ada <ada@example.test>', subject: 'Hello there', body: 'Hi' }, ...extra],
});

test.describe('a new device', () => {
  const copy = () => ({
    version: 1,
    account: LIVE_ACCOUNT,
    updatedAt: Date.now(),
    sections: {
      snippets: [{ id: 'remote-snippet', trigger: ';restored', body: 'Restored from Gmail' }],
      snoozed: [
        { id: 'snooze-known', threadId: 'snooze-known', subject: KNOWN_SNOOZE, from: 'Leo Park', wakeAt: Date.now() + 3 * DAY_MS },
      ],
      replyTracking: { mode: 'on' },
    },
  });

  const newDeviceMailbox = (): MockMailbox =>
    liveMailbox([
      { id: 'sync-copy', from: 'me', subject: 'MailFlowAI settings backup. Safe to leave alone.', body: JSON.stringify(copy()), labels: [SYNC_LABEL_ID] },
      { id: 'snooze-known', from: 'Leo Park <leo@example.test>', subject: KNOWN_SNOOZE, body: 'Booked', labels: [SNOOZE_LABEL_ID] },
      { id: 'snooze-unknown', from: 'Mia Chen <mia@example.test>', subject: UNKNOWN_SNOOZE, body: 'Waiting', labels: [SNOOZE_LABEL_ID] },
    ]);

  test('settings and snooze wake times are restored from Gmail', async ({ page }) => {
    await openLiveMailbox(page, newDeviceMailbox());
    await openSync(page);
    await expect(syncDialog(page).getByRole('status')).toContainText('Last synced');
    await page.keyboard.press('Escape');
    await runCommand(page, 'Settings: Snippets');
    await expect(savedSnippets(page)).toContainText(';restored');
    await page.keyboard.press('Escape');
    await goTo(page, 'snoozed');
    const snoozed = page.getByRole('region', { name: 'Snoozed' });
    await expect(snoozed.getByRole('listitem').filter({ hasText: KNOWN_SNOOZE })).toContainText('Returns');
  });

  test('the reply tracking choice comes back from Gmail', async ({ page }) => {
    await openLiveMailbox(page, newDeviceMailbox());
    await openSync(page);
    await expect(syncDialog(page).getByRole('status')).toContainText('Last synced');
    await page.keyboard.press('Escape');
    await goTo(page, 'automations');
    const card = page.getByRole('region', { name: 'Reply tracking settings' });
    await expect(card.getByRole('switch', { name: 'Track replies in Gmail' })).toBeChecked();
  });

  test('mail left under Snoozed with no wake time is listed and can be unsnoozed', async ({ page }) => {
    await openLiveMailbox(page, newDeviceMailbox());
    await goTo(page, 'snoozed');
    const item = page.getByRole('region', { name: 'Snoozed' }).getByRole('listitem').filter({ hasText: UNKNOWN_SNOOZE });
    await expect(item).toContainText('No wake time saved');
    await item.getByRole('button', { name: 'Unsnooze now' }).click();
    await expect(item).toHaveCount(0);
    await goTo(page, 'inbox');
    await expect(page.locator('#main-content').getByTestId('email-row').filter({ hasText: UNKNOWN_SNOOZE })).toBeVisible();
  });
});

test.describe('writing to Gmail', () => {
  type Capture = { insert: Record<string, unknown> | null; label: Record<string, unknown> | null; inserts: number };

  const decodeBody = (raw: string): string =>
    Buffer.from(Buffer.from(raw, 'base64url').toString('utf8').split('\r\n\r\n')[1].replace(/\s+/g, ''), 'base64').toString('utf8');

  const capture = async (page: Page, mailbox: MockMailbox): Promise<Capture> => {
    const seen: Capture = { insert: null, label: null, inserts: 0 };
    await page.route('**/gmail/v1/users/me/labels', async (route) => {
      if (route.request().method() === 'POST') seen.label = route.request().postDataJSON();
      await route.fallback();
    });
    await page.route('**/gmail/v1/users/me/messages', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      seen.insert = route.request().postDataJSON();
      seen.inserts += 1;
      mailbox.messages.push({
        id: `copy-${seen.inserts}`,
        from: 'me',
        subject: 'MailFlowAI settings backup. Safe to leave alone.',
        body: decodeBody(String(seen.insert?.raw)),
        labels: seen.insert?.labelIds as string[],
      });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, json: { id: `copy-${seen.inserts}`, threadId: `copy-${seen.inserts}` } });
    });
    return seen;
  };

  test('a change is written once, as a hidden labelled message without tokens, and an unchanged state is not rewritten', async ({ page }) => {
    await page.clock.install();
    const mailbox = liveMailbox([], false);
    await openLiveMailbox(page, mailbox);
    const seen = await capture(page, mailbox);
    await addSnippet(page, 'sig', 'Best, Jordan');
    await page.keyboard.press('Escape');
    await page.clock.fastForward(WRITE_WAIT);
    await expect.poll(() => seen.inserts).toBe(1);

    expect(seen.label).toMatchObject({ labelListVisibility: 'labelHide', messageListVisibility: 'hide' });
    expect(seen.insert?.labelIds).not.toContain('INBOX');
    expect(seen.insert?.labelIds).not.toContain('UNREAD');
    const raw = Buffer.from(String(seen.insert?.raw), 'base64url').toString('utf8');
    expect(raw).toMatch(/^Subject: MailFlowAI settings backup/);
    const body = decodeBody(String(seen.insert?.raw));
    const written = JSON.parse(body);
    expect(written.sections.snippets).toEqual([expect.objectContaining({ trigger: ';sig' })]);
    expect(body).not.toMatch(/token|layout-test-token/i);

    await page.clock.fastForward(WRITE_WAIT);
    await openSync(page);
    await syncDialog(page).getByRole('button', { name: 'Sync now' }).click();
    await expect(syncDialog(page).getByRole('status')).toContainText('Last synced');
    expect(seen.inserts).toBe(1);
  });
});
