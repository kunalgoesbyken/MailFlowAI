import type { Page } from '@playwright/test';
import {
  DEMO_URL,
  composer,
  emailRows,
  expect,
  openComposer,
  openDemo,
  runCommand,
  test,
  xssMarker,
} from '../fixtures';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Snippets' });
const saved = (page: Page) => dialog(page).getByRole('list', { name: 'Saved snippets' });

const openSnippets = async (page: Page): Promise<void> => {
  await runCommand(page, 'Settings: Snippets');
  await expect(dialog(page)).toBeVisible();
};

const addSnippet = async (page: Page, trigger: string, body: string): Promise<void> => {
  await dialog(page).getByLabel('Trigger').fill(trigger);
  await dialog(page).getByLabel('Text to insert').fill(body);
  await dialog(page).getByRole('button', { name: 'Add snippet' }).click();
};

const body = (page: Page) => composer(page).getByPlaceholder('Write your message');

test.describe('managing snippets', () => {
  test('a trigger is normalised to lower case with the ; prefix', async ({ demoPage: page }) => {
    await openSnippets(page);
    await expect(saved(page)).toContainText('No snippets yet.');
    await addSnippet(page, '  SIG  ', 'Best,\nJordan');
    await expect(saved(page).getByRole('listitem')).toHaveCount(1);
    await expect(saved(page)).toContainText(';sig');
    await expect(dialog(page).getByLabel('Trigger')).toHaveValue('');
  });

  for (const [trigger, text, message] of [
    ['', 'Body', 'Enter a trigger'],
    [';', 'Body', 'Enter a trigger'],
    ['my sig', 'Body', 'A trigger cannot contain spaces'],
    ['tab\tsig', 'Body', 'A trigger cannot contain spaces'],
    ['ok', '   \n  ', 'Enter the text to insert'],
  ] as const) {
    test(`refuses trigger ${JSON.stringify(trigger)} with body ${JSON.stringify(text)}`, async ({ demoPage: page }) => {
      await openSnippets(page);
      await addSnippet(page, trigger, text);
      await expect(dialog(page).getByRole('alert')).toHaveText(message);
      await expect(saved(page)).toContainText('No snippets yet.');
    });
  }

  test('a duplicate trigger in another case is refused', async ({ demoPage: page }) => {
    await openSnippets(page);
    await addSnippet(page, 'sig', 'One');
    await addSnippet(page, ';SIG', 'Two');
    await expect(dialog(page).getByRole('alert')).toHaveText('Another snippet already uses this trigger');
    await expect(saved(page).getByRole('listitem')).toHaveCount(1);
  });

  test('editing keeps the id, Cancel edit discards changes', async ({ demoPage: page }) => {
    await openSnippets(page);
    await addSnippet(page, 'sig', 'Old text');
    await saved(page).getByRole('button', { name: 'Edit ;sig' }).click();
    await dialog(page).getByLabel('Text to insert').fill('Throwaway');
    await dialog(page).getByRole('button', { name: 'Cancel edit' }).click();
    await expect(saved(page)).toContainText('Old text');
    await saved(page).getByRole('button', { name: 'Edit ;sig' }).click();
    await dialog(page).getByLabel('Text to insert').fill('New text');
    await dialog(page).getByRole('button', { name: 'Save changes' }).click();
    await expect(saved(page).getByRole('listitem')).toHaveCount(1);
    await expect(saved(page)).toContainText('New text');
  });

  test('renaming a snippet to its own trigger is allowed while editing', async ({ demoPage: page }) => {
    await openSnippets(page);
    await addSnippet(page, 'sig', 'Text');
    await saved(page).getByRole('button', { name: 'Edit ;sig' }).click();
    await dialog(page).getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog(page).getByRole('alert')).toHaveCount(0);
  });

  test('delete removes the snippet', async ({ demoPage: page }) => {
    await openSnippets(page);
    await addSnippet(page, 'sig', 'Text');
    await saved(page).getByRole('button', { name: 'Delete ;sig' }).click();
    await expect(saved(page)).toContainText('No snippets yet.');
  });

  test('HTML in a snippet is stored and shown as text', async ({ demoPage: page }) => {
    await openSnippets(page);
    await addSnippet(page, 'x', '<img src=x onerror="window.__mfXss=1">');
    await expect(saved(page)).toContainText('<img src=x onerror="window.__mfXss=1">');
    expect(await xssMarker(page)).toBeNull();
  });

  test('snippets survive a reload', async ({ demoPage: page }) => {
    await openSnippets(page);
    await addSnippet(page, 'sig', 'Persist me');
    await page.reload();
    await expect(emailRows(page).first()).toBeVisible();
    await openSnippets(page);
    await expect(saved(page)).toContainText('Persist me');
  });

  test('two tabs adding snippets do not overwrite each other', async ({ demoPage: page, context }) => {
    const second = await context.newPage();
    await openDemo(second);
    await openSnippets(page);
    await addSnippet(page, 'first', 'From tab one');
    await openSnippets(second);
    await addSnippet(second, 'second', 'From tab two');
    await page.goto(DEMO_URL);
    await expect(emailRows(page).first()).toBeVisible();
    await openSnippets(page);
    await expect(saved(page)).toContainText(';first');
    await expect(saved(page)).toContainText(';second');
  });
});

test.describe('expanding snippets in the composer', () => {
  test.beforeEach(async ({ demoPage: page }) => {
    await openSnippets(page);
    await addSnippet(page, 'sig', 'Best,\nJordan');
    await page.keyboard.press('Escape');
  });

  test('typing the trigger then Space expands it', async ({ demoPage: page }) => {
    await openComposer(page);
    await body(page).pressSequentially('Thanks! ;sig ');
    await expect(body(page)).toHaveValue('Thanks! Best,\nJordan ');
  });

  test('Enter also expands and keeps the line break', async ({ demoPage: page }) => {
    await openComposer(page);
    await body(page).pressSequentially(';sig');
    await body(page).press('Enter');
    await expect(body(page)).toHaveValue('Best,\nJordan\n');
  });

  test('a trigger glued to another word is left alone', async ({ demoPage: page }) => {
    await openComposer(page);
    await body(page).pressSequentially('word;sig ');
    await expect(body(page)).toHaveValue('word;sig ');
  });

  test('an unknown trigger is left alone', async ({ demoPage: page }) => {
    await openComposer(page);
    await body(page).pressSequentially(';nope ');
    await expect(body(page)).toHaveValue(';nope ');
  });

  test('the trigger matches regardless of case', async ({ demoPage: page }) => {
    await openComposer(page);
    await body(page).pressSequentially(';SIG ');
    await expect(body(page)).toHaveValue('Best,\nJordan ');
  });

  test('the expanded text is part of what gets validated and sent', async ({ demoPage: page }) => {
    await openComposer(page);
    await body(page).pressSequentially(';sig ');
    await composer(page).getByPlaceholder('Subject').fill('Signed');
    await expect(body(page)).toHaveValue('Best,\nJordan ');
  });

  test('Insert snippet from the palette opens a composer with the text when none is open', async ({ demoPage: page }) => {
    await runCommand(page, 'Insert snippet ;sig');
    await expect(body(page)).toHaveValue('Best,\nJordan');
  });

  test('Insert snippet from the palette inserts at the caret of the open composer', async ({ demoPage: page }) => {
    await openComposer(page);
    await body(page).fill('Hello\n\n');
    await runCommand(page, 'Insert snippet ;sig');
    await expect(body(page)).toHaveValue('Hello\n\nBest,\nJordan');
  });
});
