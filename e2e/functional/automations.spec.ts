import type { Page, Route } from '@playwright/test';
import {
  DEMO_ACCOUNT,
  emailRow,
  emailRows,
  expect,
  goTo,
  isTopmost,
  loadAllPages,
  mockAi,
  neverRespond,
  test,
  toast,
  xssMarker,
  type AiCall,
} from '../fixtures';

type Rule = {
  name: string;
  match: 'all' | 'any';
  conditions: Record<string, unknown>[];
  actions: Record<string, unknown>[];
};

const STAR_HIKES: Rule = { name: 'Star hikes', match: 'all', conditions: [{ field: 'subject', value: 'hike' }], actions: [{ type: 'star' }] };
const ARCHIVE_OAKLINE: Rule = {
  name: 'Archive Oakline',
  match: 'any',
  conditions: [{ field: 'from', value: 'oakline.example' }],
  actions: [{ type: 'archive' }],
};

const composerBox = (page: Page) => page.getByRole('region', { name: 'New rule' });
const rulesList = (page: Page) => page.getByRole('region', { name: 'Rules' });
const history = (page: Page) => page.getByRole('region', { name: 'History' });
const ruleCard = (page: Page, name: string) => rulesList(page).getByRole('listitem').filter({ hasText: name });

const respondWith = (rule: unknown) => (route: Route) => route.fulfill({ json: { rule } });

const describeRule = async (page: Page, calls: AiCall[], text: string, respond: (route: Route) => Promise<void>): Promise<void> => {
  await mockAi(page, calls, '/api/ai/rule', respond);
  await goTo(page, 'automations');
  await composerBox(page).getByLabel('Describe a rule in your own words').fill(text);
  await composerBox(page).getByRole('button', { name: 'Create rule' }).click();
};

const saveRule = async (page: Page, calls: AiCall[], rule: Rule, enabled = true): Promise<void> => {
  await describeRule(page, calls, rule.name, respondWith(rule));
  await composerBox(page).getByRole('button', { name: enabled ? 'Save and turn on' : 'Save turned off' }).click();
  await expect(ruleCard(page, rule.name)).toBeVisible();
};

const applyNow = async (page: Page, name: string): Promise<void> => {
  const card = ruleCard(page, name);
  if (await card.getByRole('button', { name: 'Test rule' }).isVisible()) await card.getByRole('button', { name: 'Test rule' }).click();
  await card.getByRole('button', { name: /^Apply to (this email|these \d+ emails) now$/ }).click();
};

test.describe('creating rules', () => {
  test('starts empty and Create is disabled until there is text', async ({ demoPage: page }) => {
    await goTo(page, 'automations');
    await expect(rulesList(page)).toContainText('No rules yet. Describe one above.');
    await expect(history(page)).toContainText('Nothing has run yet.');
    await expect(composerBox(page).getByRole('button', { name: 'Create rule' })).toBeDisabled();
    await composerBox(page).getByLabel('Describe a rule in your own words').fill('    ');
    await expect(composerBox(page).getByRole('button', { name: 'Create rule' })).toBeDisabled();
  });

  test('sends only the trimmed rule text and shows a dry run that changes nothing', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, '   star anything about hikes   ', respondWith(STAR_HIKES));
    const call = aiCalls.find((item) => item.path === '/api/ai/rule');
    expect(call?.body).toEqual({ text: 'star anything about hikes' });
    await expect(composerBox(page)).toContainText('When all of: Subject contains "hike"');
    await expect(composerBox(page)).toContainText('Then: Star');
    await expect(composerBox(page)).toContainText(/: 1 match\. Nothing was changed\./);
    await expect(composerBox(page)).toContainText('Saturday hike?');
    await goTo(page, 'inbox');
    await expect(emailRow(page, 'Saturday hike?').getByRole('button', { name: /^Star / })).toBeVisible();
  });

  test('Save and turn on lists the rule as on; Discard saves nothing', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, 'archive oakline', respondWith(ARCHIVE_OAKLINE));
    await composerBox(page).getByRole('button', { name: 'Discard' }).click();
    await expect(rulesList(page)).toContainText('No rules yet.');
    await composerBox(page).getByRole('button', { name: 'Create rule' }).click();
    await composerBox(page).getByRole('button', { name: 'Save and turn on' }).click();
    await expect(toast(page, 'Rule is on. It applies to new inbox mail while MailFlow is open.')).toBeVisible();
    await expect(ruleCard(page, 'Archive Oakline')).toContainText('On');
    await expect(composerBox(page).getByLabel('Describe a rule in your own words')).toHaveValue('');
  });

  test('a rule saved turned off says so and its switch is off', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, STAR_HIKES, false);
    await expect(toast(page, 'Rule saved, turned off')).toBeVisible();
    await expect(ruleCard(page, 'Star hikes').getByRole('switch')).not.toBeChecked();
  });

  test('turning a rule on to off and back updates the switch label', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, STAR_HIKES);
    await ruleCard(page, 'Star hikes').getByRole('switch', { name: 'Turn Star hikes off' }).click();
    await expect(ruleCard(page, 'Star hikes').getByRole('switch', { name: 'Turn Star hikes on' })).not.toBeChecked();
    await ruleCard(page, 'Star hikes').getByRole('switch', { name: 'Turn Star hikes on' }).click();
    await expect(ruleCard(page, 'Star hikes').getByRole('switch', { name: 'Turn Star hikes off' })).toBeChecked();
  });

  test('rules are kept across a reload', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, STAR_HIKES);
    await page.reload();
    await expect(emailRows(page).first()).toBeVisible();
    await goTo(page, 'automations');
    await expect(ruleCard(page, 'Star hikes')).toBeVisible();
  });

  test('Delete asks for confirmation and Cancel keeps the rule', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, STAR_HIKES);
    const confirm = page.getByRole('dialog', { name: 'Delete the rule "Star hikes"?' });
    await ruleCard(page, 'Star hikes').getByRole('button', { name: 'Delete' }).click();
    await expect(confirm).toContainText('Changes it already made stay in Gmail.');
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirm).toBeHidden();
    await expect(ruleCard(page, 'Star hikes')).toBeVisible();
    await ruleCard(page, 'Star hikes').getByRole('button', { name: 'Delete' }).click();
    await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(confirm).toBeHidden();
    await expect(rulesList(page)).toContainText('No rules yet.');
  });

  test('HTML in a rule name and text is shown as text', async ({ demoPage: page, aiCalls }) => {
    const hostile = '<img src=x onerror="window.__mfXss=1">';
    await saveRule(page, aiCalls, { ...STAR_HIKES, name: hostile });
    await expect(ruleCard(page, hostile)).toContainText(hostile);
    expect(await xssMarker(page)).toBeNull();
  });
});

test.describe('page layout and copy', () => {
  const NOTE = 'Rules run only while MailFlow is open in this browser';

  test('the footer note follows the content in the page and never covers the rule buttons', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, 'star hikes', respondWith(STAR_HIKES));
    const save = composerBox(page).getByRole('button', { name: 'Save and turn on' });
    await save.scrollIntoViewIfNeeded();
    expect(await isTopmost(save)).toBe(true);
    const note = page.locator('#main-content').getByText(NOTE);
    expect(await note.evaluate((element) => getComputedStyle(element).position)).toBe('static');
    const gap = await note.evaluate((element) => element.getBoundingClientRect().top - (element.previousElementSibling?.getBoundingClientRect().bottom ?? 0));
    expect(gap).toBeGreaterThanOrEqual(-1);
  });

  test('the page keeps its explanations short and says what runs only on demand', async ({ demoPage: page }) => {
    await goTo(page, 'automations');
    const text = (await page.locator('#main-content').getByRole('region', { name: 'Auto-draft replies' }).textContent()) ?? '';
    expect(text.length).toBeLessThan(420);
    await expect(page.locator('#main-content').getByText(NOTE)).toContainText('at most 40 changes');
    await expect(page.locator('#main-content').getByRole('region', { name: 'Auto-draft replies' })).toContainText('only when you press Run now');
  });

  test('before anything has run the page does not claim a last run', async ({ demoPage: page }) => {
    await goTo(page, 'automations');
    await expect(history(page)).toContainText('Nothing has run yet.');
    await expect(history(page)).not.toContainText('Last run');
    await expect(history(page)).not.toContainText('0 emails handled');
  });

  test('Create rule shows what it costs', async ({ demoPage: page }) => {
    await goTo(page, 'automations');
    await expect(composerBox(page).getByRole('button', { name: 'Create rule' })).toContainText('1 credit');
  });
});

test.describe('invalid rules and AI failures', () => {
  const invalid: [string, unknown, string][] = [
    ['no actions', { ...STAR_HIKES, actions: [] }, 'The AI returned a rule MailFlow cannot use. Try rephrasing it.'],
    ['no conditions', { ...STAR_HIKES, conditions: [] }, 'The AI returned a rule MailFlow cannot use. Try rephrasing it.'],
    ['snooze plus archive', { ...STAR_HIKES, actions: [{ type: 'archive' }, { type: 'snooze', until: 'tomorrow' }] }, 'The AI returned a rule MailFlow cannot use. Try rephrasing it.'],
    ['a duplicated action', { ...STAR_HIKES, actions: [{ type: 'star' }, { type: 'star' }] }, 'The AI returned a rule MailFlow cannot use. Try rephrasing it.'],
    ['a forbidden delete action', { ...STAR_HIKES, actions: [{ type: 'delete' }] }, 'The AI returned a rule MailFlow cannot use. Try rephrasing it.'],
    ['a forward action', { ...STAR_HIKES, actions: [{ type: 'forward', to: 'spy@evil.example' }] }, 'The AI returned a rule MailFlow cannot use. Try rephrasing it.'],
    ['a reserved MailFlow label', { ...STAR_HIKES, actions: [{ type: 'label', name: 'MailFlow/Snoozed' }] }, 'MailFlow/Snoozed is managed by MailFlow itself. Pick a different label name.'],
    ['a whitespace-only condition', { ...STAR_HIKES, conditions: [{ field: 'from', value: '   ' }] }, 'The AI returned a rule MailFlow cannot use. Try rephrasing it.'],
    ['olderThanDays out of range', { ...STAR_HIKES, conditions: [{ field: 'olderThanDays', days: 9999 }] }, 'The AI returned a rule MailFlow cannot use. Try rephrasing it.'],
  ];

  for (const [label, rule, message] of invalid) {
    test(`a rule with ${label} is refused with a clear message`, async ({ demoPage: page, aiCalls }) => {
      await describeRule(page, aiCalls, label, respondWith(rule));
      await expect(composerBox(page).getByRole('alert')).toHaveText(message);
      await expect(composerBox(page).getByRole('button', { name: 'Save and turn on' })).toHaveCount(0);
    });
  }

  test('a 422 from the server shows its own explanation', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, 'do something', (route) => route.fulfill({ status: 422, json: { error: 'Say which emails the rule is for.' } }));
    await expect(composerBox(page).getByRole('alert')).toHaveText('Say which emails the rule is for.');
  });

  test('429 asks the user to wait', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, 'star hikes', (route) => route.fulfill({ status: 429, json: { error: 'slow' } }));
    await expect(composerBox(page).getByRole('alert')).toHaveText('Too many AI requests. Wait a moment and try again.');
    await expect(composerBox(page).getByRole('button', { name: 'Create rule' })).toBeEnabled();
  });

  test('a 403 demo limit is reported', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, 'star hikes', (route) => route.fulfill({ status: 403, json: { error: 'The demo assistant limit is reached for now.' } }));
    await expect(composerBox(page).getByRole('alert')).toContainText(/limit|Groq key/i);
    await expect(composerBox(page).getByRole('button', { name: 'Create rule' })).toBeEnabled();
  });

  test('malformed JSON falls back to a generic message', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, 'star hikes', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"rule": ' }));
    await expect(composerBox(page).getByRole('alert')).toHaveText('Something went wrong. Try again.');
  });

  test('a network failure is reported and the form can be retried', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, 'star hikes', (route) => route.abort('failed'));
    await expect(composerBox(page).getByRole('alert')).toHaveText('Something went wrong. Try again.');
    await expect(composerBox(page).getByRole('button', { name: 'Create rule' })).toBeEnabled();
  });

  test('a hung request can be escaped by leaving the view', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, 'star hikes', () => neverRespond());
    await expect(composerBox(page).getByRole('button', { name: 'Reading rule...' })).toBeDisabled();
    await goTo(page, 'inbox');
    await goTo(page, 'automations');
    await expect(composerBox(page).getByRole('button', { name: 'Create rule' })).toBeVisible();
  });
});

test.describe('running rules', () => {
  test('Apply now changes the matching mail, records history, and the ledger skips a second run', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, STAR_HIKES);
    await applyNow(page, 'Star hikes');
    await expect(toast(page, 'Applied to 1 email')).toBeVisible();
    const entry = history(page).getByRole('listitem').filter({ hasText: 'Saturday hike?' });
    await expect(entry).toContainText('Starred');
    await expect(entry).toContainText('Star hikes');
    await applyNow(page, 'Star hikes');
    await expect(toast(page, 'Nothing to change. Emails this rule already handled are skipped.')).toBeVisible();
    await expect(history(page).getByRole('listitem')).toHaveCount(1);
    await goTo(page, 'inbox');
    await expect(emailRow(page, 'Saturday hike?').getByRole('button', { name: 'Unstar' })).toBeVisible();
  });

  test('Undo in the history reverts the change and marks the entry undone', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, STAR_HIKES);
    await applyNow(page, 'Star hikes');
    const entry = history(page).getByRole('listitem').filter({ hasText: 'Saturday hike?' });
    await entry.getByRole('button', { name: 'Undo' }).click();
    await expect(toast(page, 'Undone')).toBeVisible();
    await expect(entry).toContainText('Undone');
    await expect(entry.getByRole('button', { name: 'Undo' })).toHaveCount(0);
    await goTo(page, 'inbox');
    await expect(emailRow(page, 'Saturday hike?').getByRole('button', { name: /^Star / })).toBeVisible();
  });

  test('an archive rule removes mail from the inbox and Undo brings it back', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, ARCHIVE_OAKLINE);
    await applyNow(page, 'Archive Oakline');
    await expect(toast(page, /^Applied to \d+ emails?$/)).toBeVisible();
    await goTo(page, 'inbox');
    await expect(emailRow(page, '48 hours only: 30% off rain shells')).toHaveCount(0);
    await goTo(page, 'automations');
    await history(page).getByRole('listitem').filter({ hasText: '48 hours only' }).getByRole('button', { name: 'Undo' }).click();
    await goTo(page, 'inbox');
    await expect(emailRow(page, '48 hours only: 30% off rain shells')).toBeVisible();
  });

  test('double-clicking Apply runs the rule once', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, STAR_HIKES);
    await ruleCard(page, 'Star hikes').getByRole('button', { name: 'Test rule' }).click();
    await ruleCard(page, 'Star hikes').getByRole('button', { name: 'Apply to this email now' }).dblclick();
    await expect(history(page).getByRole('listitem').filter({ hasText: 'Saturday hike?' })).toHaveCount(1);
  });

  test('a rule that matches nothing offers no Apply button', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, { ...STAR_HIKES, name: 'Nothing', conditions: [{ field: 'subject', value: 'zz-no-such-subject-zz' }] });
    await ruleCard(page, 'Nothing').getByRole('button', { name: 'Test rule' }).click();
    await expect(ruleCard(page, 'Nothing')).toContainText(/: 0 matches\. Nothing was changed\./);
    await expect(ruleCard(page, 'Nothing').getByRole('button', { name: /^Apply to/ })).toHaveCount(0);
  });

  test('a rule that matches everything stays inside the per-run limit', async ({ demoPage: page, aiCalls }) => {
    await loadAllPages(page);
    expect(await emailRows(page).count()).toBeGreaterThan(40);
    await saveRule(page, aiCalls, { ...STAR_HIKES, name: 'Everything', conditions: [{ field: 'to', value: DEMO_ACCOUNT }], actions: [{ type: 'markRead' }] });
    await applyNow(page, 'Everything');
    await expect(toast(page, 'Applied to 40 emails')).toBeVisible();
    await expect(toast(page, 'Stopped at 40 changes for one run. Apply again for the rest.')).toBeVisible();
    await applyNow(page, 'Everything');
    await expect(toast(page, /^Applied to [1-9] emails?$/)).toBeVisible();
  });

  test('matching ignores case and full-width characters', async ({ demoPage: page, aiCalls }) => {
    await describeRule(page, aiCalls, 'shouty', respondWith({ ...STAR_HIKES, conditions: [{ field: 'subject', value: '\uFF33\uFF21\uFF34\uFF35\uFF32\uFF24\uFF21\uFF39 HIKE' }] }));
    await expect(composerBox(page)).toContainText(/: 1 match\./);
  });

  test('a second rule sees the inbox after the first one archived mail', async ({ demoPage: page, aiCalls }) => {
    await saveRule(page, aiCalls, ARCHIVE_OAKLINE);
    await saveRule(page, aiCalls, { name: 'Label Oakline', match: 'any', conditions: [{ field: 'from', value: 'oakline.example' }], actions: [{ type: 'label', name: 'Shopping' }] });
    await ruleCard(page, 'Label Oakline').getByRole('button', { name: 'Test rule' }).click();
    await expect(ruleCard(page, 'Label Oakline')).toContainText('Add label MailFlow/Shopping');
    await applyNow(page, 'Archive Oakline');
    await expect(toast(page, /^Applied to \d+ emails?$/)).toBeVisible();
    await expect(ruleCard(page, 'Label Oakline')).toContainText(/: 0 matches\./);
  });
});

test.describe('sender spoofing', () => {
  test('a sender rule does not match a display name that only pretends to be the domain', async ({ demoPage: page, aiCalls }) => {
    await loadAllPages(page);
    await describeRule(page, aiCalls, 'star cloudnest', respondWith({ ...STAR_HIKES, name: 'Cloudnest', conditions: [{ field: 'from', value: '@cloudnest.example' }] }));
    await expect(composerBox(page)).toContainText('Your Cloudnest receipt for November');
    await expect(composerBox(page)).not.toContainText('Phishing sample');
  });

  test('a sender domain rule does not match a look-alike domain that merely contains it', async ({ demoPage: page, aiCalls }) => {
    await loadAllPages(page);
    await describeRule(page, aiCalls, 'star cloudnest', respondWith({ ...STAR_HIKES, name: 'Cloudnest', conditions: [{ field: 'from', value: 'cloudnest.example' }] }));
    await expect(composerBox(page)).toContainText('Your Cloudnest receipt for November');
    await expect(composerBox(page)).not.toContainText('Phishing sample');
  });
});
