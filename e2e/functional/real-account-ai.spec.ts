import type { Page } from '@playwright/test';
import { DEMO_HEADER, expect, goTo, mockAi, test, type AiCall } from '../fixtures';
import { installGoogleIdentity } from '../google-identity';
import { LIVE_PATH, routeGmail, type MockMailbox } from '../layout/helpers';
import { searchTranslation } from '../search-filters';

const ACCOUNT = 'ai-tester@mailflow.test';
const RULE_TEXT = 'star mail about hikes';
const SEARCH_TEXT = 'mail from Hannah about the bakery';
const FORBIDDEN_HEADERS = ['authorization', 'x-mailflow-provider', DEMO_HEADER];
const SETUP_READY = { googleClientId: true, groqApiKey: true };
const RULE = { name: 'Star hikes', match: 'all', conditions: [{ field: 'subject', value: 'hike' }], actions: [{ type: 'star' }] };

const MAILBOX: MockMailbox = {
  account: ACCOUNT,
  labels: [{ id: 'Label_private', name: 'Private client work', type: 'user' }],
  messages: [{ id: 'm1', from: 'Hannah <hannah@mailflow.test>', subject: 'Saturday hike?', body: 'Are you in?' }],
};

const signIn = async (page: Page): Promise<void> => {
  await installGoogleIdentity(page, { token: 'ai-token' });
  await routeGmail(page, MAILBOX);
  await page.route('**/api/setup', (route) => route.fulfill({ json: SETUP_READY }));
  await page.goto(LIVE_PATH);
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page.getByRole('complementary', { name: 'Mailboxes' })).toBeVisible({ timeout: 20_000 });
};

const carriesNoCredentials = (call: AiCall | undefined): void => {
  expect(call).toBeDefined();
  for (const header of FORBIDDEN_HEADERS) expect(call?.headers[header], header).toBeUndefined();
};

test.describe('AI requests from a real account', () => {
  test('creating a rule sends the typed text and no credentials', async ({ page, aiCalls }) => {
    await signIn(page);
    await mockAi(page, aiCalls, '/api/ai/rule', (route) => route.fulfill({ json: { rule: RULE } }));
    await goTo(page, 'automations');
    const composerBox = page.getByRole('region', { name: 'New rule' });
    await composerBox.getByLabel('Describe a rule in your own words').fill(RULE_TEXT);
    await composerBox.getByRole('button', { name: 'Create rule' }).click();
    await expect(composerBox).toContainText('Subject contains "hike"');

    const call = aiCalls.find((item) => item.path === '/api/ai/rule');
    carriesNoCredentials(call);
    expect(call?.body).toEqual({ text: RULE_TEXT });
  });

  test('AI search sends the description without label names or credentials', async ({ page, aiCalls }) => {
    await signIn(page);
    await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ json: searchTranslation({ from: ['hannah'] }) }));
    await page.getByRole('button', { name: 'Search with AI' }).click();
    const box = page.getByRole('textbox', { name: 'Describe the mail you want to find' });
    await box.fill(SEARCH_TEXT);
    await box.press('Enter');
    await expect(page.getByRole('textbox', { name: 'Gmail search query' })).toHaveValue('from:"hannah"');

    const call = aiCalls.find((item) => item.path === '/api/ai/search');
    carriesNoCredentials(call);
    expect(Object.keys(call?.body as object).sort()).toEqual(['categories', 'searchFields', 'text', 'today']);
    expect(JSON.stringify(call?.body)).not.toContain('Private client work');
  });

  test('the credits check carries no credentials either', async ({ page, aiCalls }) => {
    await signIn(page);
    await expect.poll(() => aiCalls.filter((call) => call.path === '/api/ai/credits').length).toBeGreaterThan(0);
    for (const call of aiCalls) carriesNoCredentials(call);
  });
});
