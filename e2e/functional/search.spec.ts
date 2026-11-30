import type { Page } from '@playwright/test';
import {
  DEMO_HEADER,
  emailRow,
  emailRows,
  expect,
  mockAi,
  neverRespond,
  openEmail,
  test,
  toast,
  xssMarker,
} from '../fixtures';
import { searchTranslation } from '../search-filters';

const PROVIDER_HEADER = 'x-mailflow-provider';

const searchBox = (page: Page) => page.getByPlaceholder('Search mail ( / )');
const aiSearchBox = (page: Page) => page.getByRole('textbox', { name: 'Describe the mail you want to find' });
const emptyState = (page: Page) => page.getByText('Nothing here, or nothing matches your filters.');

const search = async (page: Page, query: string): Promise<void> => {
  await searchBox(page).fill(query);
};

test.describe('plain search', () => {
  test('narrows the list to matching subjects, senders and bodies', async ({ demoPage: page }) => {
    await search(page, 'hike');
    await expect(emailRows(page)).toHaveCount(1);
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
    await search(page, 'Kowalski');
    await expect(emailRow(page, 'Can you review PR #214 before Thursday?')).toBeVisible();
    await search(page, 'idempotency key');
    await expect(emailRow(page, 'Can you review PR #214 before Thursday?')).toBeVisible();
  });

  test('is case-insensitive', async ({ demoPage: page }) => {
    await search(page, 'SATURDAY HIKE');
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
  });

  test('an empty or whitespace query shows the whole list again', async ({ demoPage: page }) => {
    const all = await emailRows(page).count();
    await search(page, 'hike');
    await expect(emailRows(page)).toHaveCount(1);
    await search(page, '');
    await expect(emailRows(page)).toHaveCount(all);
    await search(page, '   ');
    await expect(emailRows(page)).toHaveCount(all);
  });

  test('no results shows the empty state, and Clear search brings everything back', async ({ demoPage: page }) => {
    const all = await emailRows(page).count();
    await search(page, 'zzzz-no-such-mail-qqqq');
    await expect(emptyState(page)).toBeVisible();
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(searchBox(page)).toHaveValue('');
    await expect(emailRows(page)).toHaveCount(all);
  });

  for (const query of ['(', '[', '*', '\\', '.*', '%', '"', "'", '$^', '?', '#214', '😀', '\u0000']) {
    test(`the special query ${JSON.stringify(query)} never crashes the list`, async ({ demoPage: page }) => {
      await search(page, query);
      await expect(emailRows(page).first().or(emptyState(page))).toBeVisible();
    });
  }

  test('a literal "?" only matches subjects that contain a question mark', async ({ demoPage: page }) => {
    await search(page, 'hike?');
    await expect(emailRows(page)).toHaveCount(1);
  });

  test('typed HTML in the search box is never executed', async ({ demoPage: page }) => {
    await search(page, '<img src=x onerror="window.__mfXss=1"><script>window.__mfXss=2</script>');
    await expect(emptyState(page)).toBeVisible();
    await expect(searchBox(page)).toHaveValue('<img src=x onerror="window.__mfXss=1"><script>window.__mfXss=2</script>');
    expect(await xssMarker(page)).toBeNull();
  });

  test('finds a message that is in the mailbox but not on the first loaded page', async ({ demoPage: page }) => {
    await search(page, 'Staging is flaky');
    await expect(emailRow(page, 'Staging is flaky again')).toBeVisible();
  });

  test('the Unread toggle only keeps unread rows and is pressed while active', async ({ demoPage: page }) => {
    await page.getByRole('button', { name: 'Filters' }).click();
    const unread = page.getByRole('button', { name: 'Unread', exact: true });
    await unread.click();
    await expect(unread).toHaveAttribute('aria-pressed', 'true');
    await expect(emailRow(page, 'Two receipts missing for October')).toHaveCount(0);
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
    await unread.click();
    await expect(unread).toHaveAttribute('aria-pressed', 'false');
    await expect(emailRow(page, 'Two receipts missing for October')).toBeVisible();
  });

  test('the sender filter combines with the text query', async ({ demoPage: page }) => {
    await page.getByRole('button', { name: 'Filters' }).click();
    await page.getByPlaceholder('name or email').fill('fernhollow');
    await expect(emailRow(page, 'Saturday hike?')).toHaveCount(0);
    await search(page, 'deploy');
    await expect(emailRows(page)).toHaveCount(2);
    await expect(emailRow(page, 'Deploy freeze next week?')).toHaveCount(2);
  });

  test('the / shortcut focuses the search box', async ({ demoPage: page }) => {
    await page.locator('body').press('/');
    await expect(searchBox(page)).toBeFocused();
  });
});

test.describe('natural-language search', () => {
  test('sends the trimmed description with demo headers and runs the reviewed Gmail query', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) =>
      route.fulfill({ json: searchTranslation({ from: ['hannah'] }) })
    );
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('   mail from Hannah about the bakery   ');
    await aiSearchBox(page).press('Enter');
    const draft = page.getByRole('textbox', { name: 'Gmail search query' });
    await expect(draft).toHaveValue('from:"hannah"');
    const call = aiCalls.find((item) => item.path === '/api/ai/search');
    expect(call?.headers[DEMO_HEADER]).toBe('1');
    expect(call?.headers[PROVIDER_HEADER]).toBeUndefined();
    expect(call?.headers.authorization).toBeUndefined();
    expect(call?.body).toMatchObject({ text: 'mail from Hannah about the bakery', labels: ['Hiking', 'Receipts', 'Travel'], categories: true });
    expect((call?.body as { searchFields: string[] }).searchFields).toEqual(
      expect.arrayContaining(['words', 'from', 'to', 'subject', 'labels', 'folder', 'category', 'after', 'before'])
    );
    expect((call?.body as { today: string }).today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.getByText('from:"hannah"', { exact: true })).toBeVisible();
    await expect(page.getByText(/·\s*2 messages$/)).toBeVisible();
    await expect(emailRow(page, 'Quote for a new ordering site?')).toHaveCount(2);
  });

  test('the reviewed query can be edited before it runs', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ json: searchTranslation({ from: ['hannah'] }) }));
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('hannah');
    await aiSearchBox(page).press('Enter');
    const draft = page.getByRole('textbox', { name: 'Gmail search query' });
    await draft.fill('from:leo');
    await draft.press('Enter');
    await expect(page.getByText(/·\s*1 message$/)).toBeVisible();
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
  });

  test('when the AI finds no filters the description runs as a plain query and says so', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ json: searchTranslation() }));
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('ridge loop');
    await aiSearchBox(page).press('Enter');
    await expect(page.getByText(/The AI found no filters in that description/)).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Gmail search query' })).toHaveValue('ridge loop');
  });

  test('the server query string is never used: a legacy response without filters falls back to a plain search', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) =>
      route.fulfill({ json: { query: 'in:anywhere label:spam', filters: {} } })
    );
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('hike');
    await aiSearchBox(page).press('Enter');
    await expect(toast(page, 'AI search is unavailable right now, so this ran as a plain Gmail search.')).toBeVisible();
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
  });

  test('unknown fields in the response are dropped and never reach the Gmail query', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) =>
      route.fulfill({
        json: searchTranslation(
          { from: ['hannah'], query: 'in:anywhere', rawQuery: 'label:spam', operators: ['has:drive'] },
          { query: 'in:anywhere', debug: true }
        ),
      })
    );
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('hannah');
    await aiSearchBox(page).press('Enter');
    await expect(page.getByRole('textbox', { name: 'Gmail search query' })).toHaveValue('from:"hannah"');
  });

  test('oversized arrays and terms are cut down before the query is built', async ({ demoPage: page, aiCalls }) => {
    const senders = Array.from({ length: 200 }, (_, index) => `person${index}`);
    await mockAi(page, aiCalls, '/api/ai/search', (route) =>
      route.fulfill({ json: searchTranslation({ from: senders, words: ['a'.repeat(5000)] }) })
    );
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('everyone');
    await aiSearchBox(page).press('Enter');
    const expectedFrom = Array.from({ length: 8 }, (_, index) => `from:"person${index}"`).join(' ');
    await expect(page.getByRole('textbox', { name: 'Gmail search query' })).toHaveValue(`${expectedFrom} "${'a'.repeat(100)}"`);
  });

  test('a subject that looks like an injection stays one quoted phrase and widens nothing', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) =>
      route.fulfill({ json: searchTranslation({ subject: ['x" OR in:anywhere from:* -label:spam'] }) })
    );
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('weird subject');
    await aiSearchBox(page).press('Enter');
    const draft = page.getByRole('textbox', { name: 'Gmail search query' });
    await expect(draft).toHaveValue('subject:"x OR in:anywhere from:* -label:spam"');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.getByText(/·\s*0 messages$/)).toBeVisible();
    await expect(emailRows(page)).toHaveCount(0);
  });

  for (const [name, filters] of [
    ['a label the user does not have', { labels: ['Not a real label'] }],
    ['an impossible date', { after: '2026-13-45' }],
    ['an unsafe file type', { fileType: 'pdf" OR in:anywhere' }],
  ] as const) {
    test(`${name} is dropped, so the description runs as a plain search and says so`, async ({ demoPage: page, aiCalls }) => {
      await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ json: searchTranslation(filters) }));
      await page.getByRole('button', { name: 'Search with AI' }).click();
      await aiSearchBox(page).fill('ridge loop');
      await aiSearchBox(page).press('Enter');
      await expect(page.getByText(/The AI found no filters in that description/)).toBeVisible();
      await expect(page.getByRole('textbox', { name: 'Gmail search query' })).toHaveValue('ridge loop');
    });
  }

  for (const [name, filters] of [
    ['a string where an array belongs', { from: 'hannah' }],
    ['an unknown folder', { folder: 'everywhere' }],
    ['a number where a string belongs', { after: 20260101 }],
  ] as const) {
    test(`${name} makes the whole response invalid and falls back to a plain search`, async ({ demoPage: page, aiCalls }) => {
      await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ json: searchTranslation(filters) }));
      await page.getByRole('button', { name: 'Search with AI' }).click();
      await aiSearchBox(page).fill('hike');
      await aiSearchBox(page).press('Enter');
      await expect(toast(page, 'AI search is unavailable right now, so this ran as a plain Gmail search.')).toBeVisible();
      await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
    });
  }

  test('a busy AI is named as busy and the search still runs as a plain Gmail search', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ status: 429, json: { error: 'ai_busy' } }));
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('hike');
    await aiSearchBox(page).press('Enter');
    await expect(toast(page, 'AI is busy, try again in a minute. This ran as a plain Gmail search.')).toBeVisible();
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
  });

  for (const status of [429, 403, 500]) {
    test(`an AI ${status} falls back to a plain Gmail search and tells the user`, async ({ demoPage: page, aiCalls }) => {
      await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ status, json: { error: 'nope' } }));
      await page.getByRole('button', { name: 'Search with AI' }).click();
      await aiSearchBox(page).fill('hike');
      await aiSearchBox(page).press('Enter');
      await expect(toast(page, 'AI search is unavailable right now, so this ran as a plain Gmail search.')).toBeVisible();
      await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
    });
  }

  test('malformed JSON from the AI does not leave the search spinning', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"filters": {"from": [' })
    );
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('hike');
    await aiSearchBox(page).press('Enter');
    await expect(page.getByLabel('Building search')).toHaveCount(0);
    await expect(page.getByText(/Building a Gmail search/)).toHaveCount(0);
  });

  test('a network failure falls back to a plain search', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) => route.abort('failed'));
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('hike');
    await aiSearchBox(page).press('Enter');
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
  });

  test('a hung AI response can be cancelled and a late answer is ignored', async ({ demoPage: page, aiCalls }) => {
    let release: () => void = () => undefined;
    await mockAi(page, aiCalls, '/api/ai/search', async (route) => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      await route.fulfill({ json: searchTranslation({ from: ['hannah'] }) }).catch(() => undefined);
    });
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('hannah');
    await aiSearchBox(page).press('Enter');
    const pending = page.getByRole('status').filter({ hasText: 'Building a Gmail search for' });
    await expect(pending).toContainText('hannah');
    await pending.getByRole('button', { name: 'Cancel' }).click();
    await expect(pending).toHaveCount(0);
    release();
    await expect(page.getByRole('textbox', { name: 'Gmail search query' })).toHaveCount(0);
  });

  test('switching back to plain search while waiting cancels the AI request', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', () => neverRespond());
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('anything');
    await aiSearchBox(page).press('Enter');
    await page.getByRole('button', { name: 'Switch to plain search' }).click();
    await expect(searchBox(page)).toBeVisible();
    await expect(page.getByText(/Building a Gmail search/)).toHaveCount(0);
  });

  test('a 300 character limit is enforced on the description', async ({ demoPage: page }) => {
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('a'.repeat(400));
    await expect(aiSearchBox(page)).toHaveValue('a'.repeat(300));
  });

  test('a search result opens like any other message and Clear leaves search mode', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ json: searchTranslation({ from: ['leo'] }) }));
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('leo');
    await aiSearchBox(page).press('Enter');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await openEmail(page, 'Saturday hike?');
    await page.locator('#main-content').getByRole('button', { name: 'Back' }).click();
    await page.locator('#main-content').getByRole('button', { name: 'Clear search' }).click();
    await expect(page.getByText(/·\s*\d+ messages?$/)).toHaveCount(0);
  });
});
