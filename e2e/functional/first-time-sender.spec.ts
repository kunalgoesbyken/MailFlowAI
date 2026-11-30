import type { Page } from '@playwright/test';
import { emailRow, expect, goTo, mockAi, test, toast } from '../fixtures';

const PRESET = 'First-time senders skip the inbox';
const COLD_SUBJECT = 'Re: quick question about your website';
const WRITTEN_TO_SUBJECTS = ['Saturday hike?', 'Two receipts missing for October', 'Re: Deploy freeze next week?'];
const BULK_SUBJECTS = ['Field Notes #112: the cost of re-renders', '48 hours only: 30% off rain shells'];

const composerBox = (page: Page) => page.getByRole('region', { name: 'New rule' });
const rulesList = (page: Page) => page.getByRole('region', { name: 'Rules' });
const ruleCard = (page: Page, name: string) => rulesList(page).getByRole('listitem').filter({ hasText: name });

const choosePreset = async (page: Page): Promise<void> => {
  await goTo(page, 'automations');
  await composerBox(page).getByRole('button', { name: PRESET, exact: true }).click();
};

test.describe('first-time sender rule', () => {
  test('the preset is one click, needs no AI and previews who it would catch', async ({ demoPage: page, aiCalls }) => {
    await choosePreset(page);
    await expect(composerBox(page)).toContainText('When all of: First-time sender');
    await expect(composerBox(page)).toContainText('Then: Add label MailFlow/Cold, Archive');
    await expect(composerBox(page)).toContainText(COLD_SUBJECT);
    for (const subject of [...WRITTEN_TO_SUBJECTS, ...BULK_SUBJECTS]) await expect(composerBox(page)).not.toContainText(subject);
    expect(aiCalls.filter((call) => call.path === '/api/ai/rule')).toEqual([]);
  });

  test('saving the preset adds one rule and applying it archives only senders you have never written to', async ({ demoPage: page }) => {
    await choosePreset(page);
    await composerBox(page).getByRole('button', { name: 'Save and turn on' }).click();
    await expect(ruleCard(page, PRESET)).toBeVisible();
    await ruleCard(page, PRESET).getByRole('button', { name: 'Test rule' }).click();
    await ruleCard(page, PRESET).getByRole('button', { name: /^Apply to (this email|these \d+ emails) now$/ }).click();
    await expect(toast(page, /^Applied to \d+ emails?/)).toBeVisible();
    await goTo(page, 'inbox');
    await expect(emailRow(page, COLD_SUBJECT)).toHaveCount(0);
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
    await expect(emailRow(page, 'Field Notes #112')).toBeVisible();
  });

  test('a rule described in words can use the first-time sender condition', async ({ demoPage: page, aiCalls }) => {
    const rule = {
      name: 'Hide strangers',
      match: 'all',
      conditions: [{ field: 'firstTimeSender' }],
      actions: [{ type: 'markRead' }],
    };
    await mockAi(page, aiCalls, '/api/ai/rule', (route) => route.fulfill({ json: { rule } }));
    await goTo(page, 'automations');
    await composerBox(page).getByLabel('Describe a rule in your own words').fill('mark mail from people I never wrote to as read');
    await composerBox(page).getByRole('button', { name: 'Create rule' }).click();
    await expect(composerBox(page)).toContainText('When all of: First-time sender');
    await expect(composerBox(page)).toContainText(COLD_SUBJECT);
  });
});
