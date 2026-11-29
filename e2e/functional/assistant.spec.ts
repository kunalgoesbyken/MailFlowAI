import type { Page } from '@playwright/test';
import {
  DEMO_ACCOUNT,
  DEMO_HEADER,
  assistantPanel,
  composer,
  detailHeading,
  expect,
  fulfillStream,
  isDesktop,
  mockChat,
  neverRespond,
  openDemo,
  sidebar,
  test,
  textChunks,
  toolChunks,
  uiStream,
  xssMarker,
  type AiCall,
} from '../fixtures';

const DEMO_LIMITED = 'The demo assistant limit is reached for now. Add your own free Groq key to keep going.';
const settingsDialog = (page: Page) => page.getByRole('dialog', { name: 'Assistant settings' });
const input = (page: Page) => assistantPanel(page).getByPlaceholder('Ask the assistant');
const sendButton = (page: Page) => assistantPanel(page).getByRole('button', { name: 'Send', exact: true });
const stopButton = (page: Page) => assistantPanel(page).getByRole('button', { name: 'Stop' });
const errorNotice = (page: Page) => assistantPanel(page).getByRole('alert');

const openAssistant = async (page: Page): Promise<void> => {
  if (!(await assistantPanel(page).isVisible())) await page.getByRole('button', { name: 'Toggle assistant' }).click();
  await expect(assistantPanel(page)).toBeVisible();
};

const ask = async (page: Page, text: string): Promise<void> => {
  await input(page).fill(text);
  await sendButton(page).click();
};

const chatCalls = (calls: AiCall[]) => calls.filter((call) => call.path === '/api/chat');

const lastUserText = (call: AiCall): string => {
  const messages = (call.body as { messages: { role: string; parts: { type: string; text?: string }[] }[] }).messages;
  const user = messages.filter((message) => message.role === 'user').at(-1);
  return user?.parts.find((part) => part.type === 'text')?.text ?? '';
};

test.describe('assistant panel', () => {
  test('is open by default on wide screens and closed on small ones', async ({ demoPage: page }) => {
    const toggle = page.getByRole('button', { name: 'Toggle assistant' });
    if (isDesktop(page)) {
      await expect(assistantPanel(page)).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    } else {
      await expect(assistantPanel(page)).toHaveCount(0);
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    }
  });

  test('Close assistant hides it and the toggle brings it back', async ({ demoPage: page }) => {
    await openAssistant(page);
    await assistantPanel(page).getByRole('button', { name: 'Close assistant' }).click();
    await expect(assistantPanel(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Toggle assistant' }).click();
    await expect(assistantPanel(page)).toBeVisible();
  });

  test('Send stays disabled for empty and whitespace-only input', async ({ demoPage: page }) => {
    await openAssistant(page);
    await expect(sendButton(page)).toBeDisabled();
    await input(page).fill('   \n  ');
    await expect(sendButton(page)).toBeDisabled();
  });

  test('a reply streams in and the request carries demo context but no Google token', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(textChunks('Hannah wants a quote before December.'))));
    await openAssistant(page);
    await ask(page, 'What does Hannah want?');
    await expect(assistantPanel(page).getByText('Hannah wants a quote before December.')).toBeVisible();
    await expect(assistantPanel(page).getByText('What does Hannah want?')).toBeVisible();
    const [call] = chatCalls(aiCalls);
    expect(call.headers[DEMO_HEADER]).toBe('1');
    expect(call.headers.authorization).toBeUndefined();
    expect(lastUserText(call)).toBe('What does Hannah want?');
    const context = (call.body as { context: { userEmail: string; recentEmails: unknown[]; currentView: string } }).context;
    expect(context.userEmail).toBe(DEMO_ACCOUNT);
    expect(context.currentView).toBe('inbox');
    expect(context.recentEmails.length).toBeLessThanOrEqual(10);
    await expect(input(page)).toHaveValue('');
  });

  test('Enter sends, Shift+Enter adds a new line, rapid Enter sends once', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(textChunks('ok'))));
    await openAssistant(page);
    await input(page).fill('line one');
    await input(page).press('Shift+Enter');
    await input(page).pressSequentially('line two');
    await expect(input(page)).toHaveValue('line one\nline two');
    await input(page).press('Enter');
    await input(page).press('Enter');
    await expect(assistantPanel(page).getByText('ok', { exact: true })).toBeVisible();
    expect(chatCalls(aiCalls)).toHaveLength(1);
    expect(lastUserText(chatCalls(aiCalls)[0])).toBe('line one\nline two');
  });

  test('a suggestion chip sends that exact prompt', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(textChunks('You have unread mail.'))));
    await openAssistant(page);
    await assistantPanel(page).getByRole('button', { name: 'Show my unread emails' }).click();
    await expect(assistantPanel(page).getByText('You have unread mail.')).toBeVisible();
    expect(lastUserText(chatCalls(aiCalls)[0])).toBe('Show my unread emails');
  });

  test('assistant markdown cannot inject images, scripts or javascript: links', async ({ demoPage: page, aiCalls }) => {
    const hostile = 'Hi <img src=x onerror="window.__mfXss=1"> ![pixel](https://evil.example/p.png) [click](javascript:window.__mfXss=2) <script>window.__mfXss=3</script>';
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(textChunks(hostile))));
    await openAssistant(page);
    await ask(page, 'hello');
    await expect(assistantPanel(page).getByText(/^Hi/)).toBeVisible();
    await expect(assistantPanel(page).locator('img')).toHaveCount(0);
    await expect(assistantPanel(page).locator('script')).toHaveCount(0);
    const links = assistantPanel(page).getByRole('link', { name: 'click' });
    if ((await links.count()) > 0) await expect(links).not.toHaveAttribute('href', /^javascript:/i);
    expect(await xssMarker(page)).toBeNull();
  });

  test('Clear chat empties the history and shows the suggestions again', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(textChunks('Answer one'))));
    await openAssistant(page);
    await ask(page, 'question');
    await expect(assistantPanel(page).getByText('Answer one')).toBeVisible();
    await assistantPanel(page).getByRole('button', { name: 'Clear chat' }).click();
    await expect(assistantPanel(page).getByText('Answer one')).toHaveCount(0);
    await expect(assistantPanel(page).getByRole('button', { name: 'Show my unread emails' })).toBeVisible();
  });

  test('chat history does not survive leaving and re-entering the demo', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(textChunks('Secret answer'))));
    await openAssistant(page);
    await ask(page, 'private question');
    await expect(assistantPanel(page).getByText('Secret answer')).toBeVisible();
    await page.getByRole('button', { name: 'Exit demo' }).first().click();
    await expect(page.getByRole('link', { name: 'Try the demo' }).first()).toBeVisible();
    await openDemo(page);
    await openAssistant(page);
    await expect(assistantPanel(page).getByText('private question')).toHaveCount(0);
    await expect(assistantPanel(page).getByText('Secret answer')).toHaveCount(0);
  });
});

test.describe('assistant tool calls', () => {
  test('composeEmail opens a draft marked as drafted by the assistant, never sends it', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) =>
      fulfillStream(route, uiStream(toolChunks('composeEmail', { to: 'carla@frontendfolks.example', subject: 'Talk slot', body: 'Yes, I would love to.' })))
    );
    await openAssistant(page);
    await ask(page, 'Tell Carla yes');
    const dialog = composer(page);
    await expect(dialog).toContainText('drafted by assistant');
    await expect(dialog.getByPlaceholder('To')).toHaveValue('carla@frontendfolks.example');
    await expect(dialog.getByPlaceholder('Subject')).toHaveValue('Talk slot');
    await expect(dialog.getByPlaceholder('Write your message')).toHaveValue('Yes, I would love to.');
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: /^Sending to/ })).toHaveCount(0);
    await dialog.getByPlaceholder('Write your message').pressSequentially(' Thanks!');
    await expect(dialog).not.toContainText('drafted by assistant');
  });

  test('a header injection attempt in the drafted recipient is not sent as extra headers', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) =>
      fulfillStream(route, uiStream(toolChunks('composeEmail', { to: 'carla@frontendfolks.example\r\nBcc: spy@evil.example', subject: 'Hi\r\nX-Evil: 1', body: 'Body' })))
    );
    await openAssistant(page);
    await ask(page, 'draft it');
    const to = composer(page).getByPlaceholder('To');
    await expect(to).toBeVisible();
    await expect(to).not.toHaveValue(/\r|\n/);
    await expect(composer(page).getByPlaceholder('Subject')).not.toHaveValue(/\r|\n/);
  });

  test('openEmail with a known id opens that message', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(toolChunks('openEmail', { emailId: 'demo-leo-hike' }))));
    await openAssistant(page);
    await ask(page, 'open the hike mail');
    await expect(detailHeading(page, 'Saturday hike?')).toBeVisible();
  });

  test('openEmail with an unknown or hostile id is ignored', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) =>
      fulfillStream(route, uiStream(toolChunks('openEmail', { emailId: '<img src=x onerror="window.__mfXss=1">' }, { ok: false, error: 'Unknown email id' })))
    );
    await openAssistant(page);
    await ask(page, 'open something');
    await expect(sendButton(page)).toBeVisible();
    await expect(page.locator('#main-content').getByRole('heading', { level: 1 })).toHaveCount(0);
    expect(await xssMarker(page)).toBeNull();
  });

  test('navigateView switches to Sent', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(toolChunks('navigateView', { view: 'sent' }))));
    await openAssistant(page);
    await ask(page, 'show sent');
    if (isDesktop(page)) await expect(sidebar(page).getByRole('button', { name: /^Sent/ })).toHaveAttribute('aria-current', 'page');
    else await expect(page.getByRole('navigation', { name: 'Mailboxes' }).getByRole('button', { name: /^Sent/ })).toHaveAttribute('aria-current', 'page');
  });

  test('navigateView to drafts lands on a real view instead of an empty unknown one', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(toolChunks('navigateView', { view: 'drafts' }))));
    await openAssistant(page);
    await ask(page, 'show drafts');
    await expect(sendButton(page)).toBeVisible();
    const current = isDesktop(page)
      ? sidebar(page).locator('nav [aria-current="page"]')
      : page.getByRole('navigation', { name: 'Mailboxes' }).locator('[aria-current="page"]');
    await expect(current).toHaveCount(1);
  });

  test('replyToEmail opens the message and a reply draft addressed to the sender', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) =>
      fulfillStream(route, uiStream(toolChunks('replyToEmail', { emailId: 'demo-leo-hike', body: 'Count me in!' })))
    );
    await openAssistant(page);
    await ask(page, 'reply yes to Leo');
    await expect(detailHeading(page, 'Saturday hike?')).toBeVisible();
    await expect(composer(page).getByPlaceholder('Write your message')).toHaveValue(/Count me in!/);
    await expect(composer(page).getByPlaceholder('To')).toHaveValue('leo.park@postbox.example');
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Re: Saturday hike?');
  });

  test('a tool call with invalid arguments does not crash the app', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(toolChunks('composeEmail', { to: 42, subject: null }))));
    await openAssistant(page);
    await ask(page, 'broken tool');
    await expect(sendButton(page)).toBeVisible();
    await expect(page.locator('#main-content')).toBeVisible();
  });
});

test.describe('assistant failures', () => {
  test('403 demo limit explains it and offers the key settings', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => route.fulfill({ status: 403, json: { error: DEMO_LIMITED } }));
    await openAssistant(page);
    await ask(page, 'hi');
    await expect(errorNotice(page)).toContainText(DEMO_LIMITED);
    await errorNotice(page).getByRole('button', { name: 'Add your Groq key' }).click();
    await expect(settingsDialog(page)).toBeVisible();
  });

  test('429 rate limit shows the shared-key message', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => route.fulfill({ status: 429, json: { error: 'rate_limited' } }));
    await openAssistant(page);
    await ask(page, 'hi');
    await expect(errorNotice(page)).toContainText('The shared assistant is rate limited right now. Add your own free Groq key to keep going.');
    await expect(sendButton(page)).toBeVisible();
  });

  test('a 500 with a non-JSON body falls back to a generic message', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => route.fulfill({ status: 500, contentType: 'text/html', body: '<h1>Internal Server Error</h1>' }));
    await openAssistant(page);
    await ask(page, 'hi');
    await expect(errorNotice(page)).toHaveText('Assistant request failed');
    await expect(assistantPanel(page).locator('h1')).toHaveCount(0);
  });

  test('a network failure shows an error and the next message still works', async ({ demoPage: page, aiCalls }) => {
    let first = true;
    await mockChat(page, aiCalls, async (route) => {
      if (first) {
        first = false;
        await route.abort('failed');
        return;
      }
      await fulfillStream(route, uiStream(textChunks('Back online')));
    });
    await openAssistant(page);
    await ask(page, 'first try');
    await expect(errorNotice(page)).toBeVisible();
    await expect(sendButton(page)).toBeVisible();
    await ask(page, 'second try');
    await expect(assistantPanel(page).getByText('Back online')).toBeVisible();
  });

  test('an error chunk in the stream is mapped to a readable message', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) =>
      fulfillStream(route, uiStream([{ type: 'start', messageId: 'm' }, { type: 'error', errorText: 'rate_limited' }]))
    );
    await openAssistant(page);
    await ask(page, 'hi');
    await expect(errorNotice(page)).toContainText('rate limited');
  });

  test('a truncated stream keeps the partial answer and the input usable', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) =>
      fulfillStream(
        route,
        uiStream(
          [{ type: 'start', messageId: 'm' }, { type: 'start-step' }, { type: 'text-start', id: 't' }, { type: 'text-delta', id: 't', delta: 'Partial ans' }],
          false
        )
      )
    );
    await openAssistant(page);
    await ask(page, 'hi');
    await expect(assistantPanel(page).getByText('Partial ans')).toBeVisible();
    await expect(sendButton(page)).toBeVisible();
    await expect(assistantPanel(page).getByText('Thinking...')).toHaveCount(0);
  });

  test('malformed stream lines do not white-screen the panel', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, 'data: {not json\n\ndata: [DONE]\n\n'));
    await openAssistant(page);
    await ask(page, 'hi');
    await expect(input(page)).toBeVisible();
    await expect(sendButton(page).or(errorNotice(page)).first()).toBeVisible();
  });

  test('a hung response shows progress and Stop recovers', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, () => neverRespond());
    await openAssistant(page);
    await ask(page, 'hi');
    await expect(assistantPanel(page).getByText('Thinking...')).toBeVisible();
    await stopButton(page).click();
    await expect(sendButton(page)).toBeVisible();
    await expect(assistantPanel(page).getByText('Thinking...')).toHaveCount(0);
  });
});

test.describe('Groq key settings', () => {
  test('rejects keys without the gsk_ prefix', async ({ demoPage: page }) => {
    await openAssistant(page);
    await assistantPanel(page).getByRole('button', { name: 'Assistant settings' }).click();
    await settingsDialog(page).getByLabel('Groq API key').fill('sk-not-groq');
    await expect(settingsDialog(page).getByText('A Groq key starts with gsk_')).toBeVisible();
    await expect(settingsDialog(page).getByRole('button', { name: 'Save key' })).toBeDisabled();
  });

  test('a saved key is masked, sent with requests and can be removed', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => fulfillStream(route, uiStream(textChunks('with key'))));
    await openAssistant(page);
    await assistantPanel(page).getByRole('button', { name: 'Assistant settings' }).click();
    await settingsDialog(page).getByLabel('Groq API key').fill('  gsk_test_abcd1234  ');
    await settingsDialog(page).getByRole('button', { name: 'Save key' }).click();
    await expect(settingsDialog(page)).toBeHidden();
    await ask(page, 'hi');
    await expect(assistantPanel(page).getByText('with key')).toBeVisible();
    expect(chatCalls(aiCalls)[0].headers['x-groq-key']).toBe('gsk_test_abcd1234');
    await assistantPanel(page).getByRole('button', { name: 'Assistant settings' }).click();
    await expect(settingsDialog(page)).toContainText('Saved key: gsk_...1234');
    await expect(settingsDialog(page)).not.toContainText('abcd1234');
    await settingsDialog(page).getByRole('button', { name: 'Remove key' }).click();
    await expect(settingsDialog(page)).not.toContainText('Saved key');
    expect(await page.evaluate(() => localStorage.getItem('mailflow_groq_key'))).toBeNull();
  });

  test('with a saved key a 429 blames the user key, not the shared one', async ({ demoPage: page, aiCalls }) => {
    await mockChat(page, aiCalls, (route) => route.fulfill({ status: 429, json: { error: 'rate_limited' } }));
    await openAssistant(page);
    await assistantPanel(page).getByRole('button', { name: 'Assistant settings' }).click();
    await settingsDialog(page).getByLabel('Groq API key').fill('gsk_test_abcd1234');
    await settingsDialog(page).getByRole('button', { name: 'Save key' }).click();
    await ask(page, 'hi');
    await expect(errorNotice(page)).toContainText('Groq rate limit reached for your key.');
  });
});
