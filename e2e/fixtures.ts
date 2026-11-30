import { test as base, expect, type Locator, type Page, type Request, type Route } from '@playwright/test';
import { assistantPanel, clickThemeToggle, closeAssistant, composeDialog, hasSidebar, openNavDrawer, paletteDialog, sidebar, themeToggle, waitForStartupNotice } from './layout/helpers';

export { expect, assistantPanel, clickThemeToggle, closeAssistant, hasSidebar, openNavDrawer, sidebar, themeToggle, waitForStartupNotice };

export const DEMO_URL = '/app?demo=1';
export const demoProfileUrl = (provider: string): string => `${DEMO_URL}&provider=${provider}`;
export const DEMO_ACCOUNT = 'demo@mailflow.app';
export const DEMO_HEADER = 'x-mailflow-demo';
export const UNDO_WINDOW_MS = 10_000;
export const SEND_SETTLE_TIMEOUT = UNDO_WINDOW_MS + 8_000;
export const FIXED_NOW = new Date('2026-11-25T09:00:00Z');
export const GROQ_KEY_HEADER = 'x-groq-key';
export const CREDITS_PATH = '/api/ai/credits';
export const CREDITS_LIMIT = 5;
export const CREDITS_EXHAUSTED = 'credits_exhausted';
const HOUR_MS = 60 * 60 * 1000;

const DESKTOP_MIN_WIDTH = 1024;

export const ALLOWED_CONSOLE_ERRORS: readonly RegExp[] = [
  /^Failed to load resource: the server responded with a status of (4\d\d|5\d\d)/,
  /^Failed to load resource: net::ERR_FAILED/,
  /^Failed to load resource: net::ERR_INTERNET_DISCONNECTED/,
];

export const SANDBOX_SCRIPT_BLOCKED = /^Blocked script execution in 'about:srcdoc' because the document's frame is sandboxed/;

export type AiCall = {
  path: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
};

export type ConsoleGuard = {
  readonly errors: string[];
  allow: (pattern: RegExp) => void;
};

type Fixtures = {
  consoleGuard: ConsoleGuard;
  aiCalls: AiCall[];
  demoPage: Page;
};

const parseBody = (request: Request): unknown => {
  const raw = request.postData();
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
};

export const recordAiCall = (calls: AiCall[], request: Request): AiCall => {
  const call: AiCall = {
    path: new URL(request.url()).pathname,
    method: request.method(),
    headers: request.headers(),
    body: parseBody(request),
  };
  calls.push(call);
  return call;
};

const AI_OFF = { error: 'AI is off in end-to-end tests' };

export const resetIn = (hours: number): string => new Date(Date.now() + hours * HOUR_MS).toISOString();

export const creditsHeaders = (remaining: number | string, reset: string = resetIn(6)): Record<string, string> => ({
  'x-ai-credits-remaining': String(remaining),
  'x-ai-credits-limit': String(CREDITS_LIMIT),
  'x-ai-credits-reset': reset,
});

export const creditsExhaustedResponse = (reset: string = resetIn(6)) => ({
  status: 429,
  headers: creditsHeaders(0, reset),
  json: { error: CREDITS_EXHAUSTED, resetAt: reset },
});

export const localTime = (page: Page, iso: string): Promise<string> =>
  page.evaluate((value) => new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(new Date(value)), iso);

export const test = base.extend<Fixtures>({
  consoleGuard: [
    async ({ page }, use) => {
      const errors: string[] = [];
      const allowed: RegExp[] = [...ALLOWED_CONSOLE_ERRORS];
      const isAllowed = (text: string) => allowed.some((pattern) => pattern.test(text));
      page.on('console', (message) => {
        if (message.type() === 'error' && !isAllowed(message.text())) errors.push(`console: ${message.text()}`);
      });
      page.on('pageerror', (error) => {
        const text = `${error.name}: ${error.message}`;
        if (!isAllowed(text)) errors.push(`pageerror: ${text}`);
      });
      await use({ errors, allow: (pattern) => allowed.push(pattern) });
      expect(errors, 'unexpected console errors or uncaught page errors').toEqual([]);
    },
    { auto: true },
  ],

  aiCalls: [
    async ({ page }, use) => {
      const calls: AiCall[] = [];
      await page.route('**/api/ai/**', async (route) => {
        const call = recordAiCall(calls, route.request());
        if (call.path === CREDITS_PATH) {
          const reset = resetIn(6);
          await route.fulfill({
            status: 200,
            headers: creditsHeaders(CREDITS_LIMIT, reset),
            json: { limit: CREDITS_LIMIT, remaining: CREDITS_LIMIT, resetAt: reset },
          });
          return;
        }
        if (call.path === '/api/ai/smart-replies') {
          await route.fulfill({ status: 200, json: { replies: [] } });
          return;
        }
        await route.fulfill({ status: 503, json: AI_OFF });
      });
      await page.route('**/api/chat', async (route) => {
        recordAiCall(calls, route.request());
        await route.fulfill({ status: 503, json: AI_OFF });
      });
      await use(calls);
      expect(
        calls.filter((call) => GROQ_KEY_HEADER in call.headers),
        'no AI request may carry a Groq key'
      ).toEqual([]);
    },
    { auto: true },
  ],

  demoPage: async ({ page }, use) => {
    await openDemo(page);
    await use(page);
  },
});

export const isDesktop = (page: Page): boolean => (page.viewportSize()?.width ?? 0) >= DESKTOP_MIN_WIDTH;

export const isTopmost = (locator: Locator): Promise<boolean> =>
  locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit !== null && element.contains(hit);
  });

export const emailRows = (page: Page): Locator => page.locator('#main-content').getByTestId('email-row');

export const emailRow = (page: Page, text: string | RegExp): Locator => emailRows(page).filter({ hasText: text });

export const openDemo = async (page: Page, url: string = DEMO_URL): Promise<void> => {
  await page.goto(url);
  await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });
};

export const landingLink = (page: Page): Locator => page.getByRole('link', { name: 'Try the demo' }).first();

export const exitDemo = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Exit demo' }).first().click();
  await expect(page).toHaveURL((url) => url.pathname === '/');
  await expect(landingLink(page)).toBeVisible();
};

export const composer = composeDialog;

export const closeComposer = (page: Page): Promise<void> => composer(page).getByRole('button', { name: 'Close', exact: true }).click();

export const palette = paletteDialog;

export const paletteInput = (page: Page): Locator => palette(page).getByRole('combobox', { name: 'Search commands and emails' });

export const toast = (page: Page, text: string | RegExp): Locator => page.locator('[data-sonner-toast]').filter({ hasText: text });

export const detailHeading = (page: Page, subject: string | RegExp): Locator =>
  page.locator('#main-content').getByRole('heading', { level: 1, name: subject });

export const loadMoreButton = (page: Page): Locator => page.getByRole('button', { name: /^Load more/ });

const SIDEBAR_LABELS = {
  inbox: 'Inbox',
  starred: 'Starred',
  sent: 'Sent',
  drafts: 'Drafts',
  important: 'Important',
  all: 'All Mail',
  spam: 'Spam',
  trash: 'Trash',
  cleanup: 'Cleanup',
  waiting: 'Waiting on reply',
  snoozed: 'Snoozed',
  insights: 'Insights',
  automations: 'Automations',
} as const;

export type View = keyof typeof SIDEBAR_LABELS;

const MORE_VIEWS: readonly View[] = ['important', 'all', 'spam', 'trash'];

const startsWith = (label: string): RegExp => new RegExp(`^${label}`);

export const navButton = (page: Page, view: View): Locator => sidebar(page).getByRole('button', { name: startsWith(SIDEBAR_LABELS[view]) });

export const goTo = async (page: Page, view: View): Promise<void> => {
  if (!hasSidebar(page)) await openNavDrawer(page);
  if (MORE_VIEWS.includes(view)) {
    const more = sidebar(page).getByRole('button', { name: 'More', exact: true });
    if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
  }
  await navButton(page, view).click();
};

export const openPalette = async (page: Page): Promise<void> => {
  await page.keyboard.press('Control+KeyK');
  await expect(paletteInput(page)).toBeFocused();
};

export const paletteOption = (page: Page, title: string | RegExp): Locator =>
  palette(page).getByRole('option').filter({ hasText: title });

export const runCommand = async (page: Page, title: string): Promise<void> => {
  await openPalette(page);
  await paletteInput(page).fill(title);
  await paletteOption(page, title).first().click();
};

export const openEmail = async (page: Page, subject: string | RegExp): Promise<void> => {
  await emailRow(page, subject).first().click();
  await expect(detailHeading(page, subject)).toBeVisible();
};

export const loadAllPages = async (page: Page): Promise<void> => {
  const button = loadMoreButton(page);
  while (await button.isVisible()) {
    const before = await emailRows(page).count();
    await button.click();
    await expect.poll(() => emailRows(page).count()).toBeGreaterThan(before);
  }
};

export const rowAction = async (page: Page, subject: string | RegExp, action: string): Promise<void> => {
  const row = emailRow(page, subject).first();
  await row.hover();
  await row.getByRole('button', { name: new RegExp(`^${action} `) }).click();
};

export const unreadBadge = async (page: Page): Promise<number> => {
  const drawerNeeded = !hasSidebar(page);
  if (drawerNeeded) await openNavDrawer(page);
  const name = (await navButton(page, 'inbox').textContent()) ?? '';
  if (drawerNeeded) await page.keyboard.press('Escape');
  const digits = name.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
};

export const fillComposer = async (
  page: Page,
  fields: { to?: string; subject?: string; body?: string; cc?: string; bcc?: string }
): Promise<void> => {
  const dialog = composer(page);
  if (fields.to !== undefined) await dialog.getByPlaceholder('To').fill(fields.to);
  if (fields.cc !== undefined) {
    if (!(await dialog.getByPlaceholder('Cc').isVisible())) await dialog.getByRole('button', { name: 'Cc', exact: true }).click();
    await dialog.getByPlaceholder('Cc').fill(fields.cc);
  }
  if (fields.bcc !== undefined) {
    if (!(await dialog.getByPlaceholder('Bcc').isVisible())) await dialog.getByRole('button', { name: 'Bcc', exact: true }).click();
    await dialog.getByPlaceholder('Bcc').fill(fields.bcc);
  }
  if (fields.subject !== undefined) await dialog.getByPlaceholder('Subject').fill(fields.subject);
  if (fields.body !== undefined) await dialog.getByPlaceholder('Write your message').fill(fields.body);
};

export const openComposer = async (page: Page): Promise<Locator> => {
  if (hasSidebar(page)) await sidebar(page).getByRole('button', { name: /^Compose/ }).click();
  else await page.getByRole('button', { name: 'Compose', exact: true }).click();
  await expect(composer(page)).toBeVisible();
  return composer(page);
};

export const sendComposer = async (page: Page): Promise<void> => {
  await composer(page).getByRole('button', { name: 'Send', exact: true }).click();
};

export const createLabel = async (page: Page, name: string): Promise<void> => {
  if (isDesktop(page)) await sidebar(page).getByRole('button', { name: 'New label' }).click();
  else await runCommand(page, 'Create label');
  const dialog = page.getByRole('dialog', { name: 'New label' });
  await dialog.getByRole('textbox', { name: 'Label name' }).fill(name);
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
};

export type StreamChunk = Record<string, unknown>;

export const uiStream = (chunks: StreamChunk[], terminated = true): string =>
  chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join('') + (terminated ? 'data: [DONE]\n\n' : '');

const opening: StreamChunk[] = [{ type: 'start', messageId: 'assistant-1' }, { type: 'start-step' }];
const closing: StreamChunk[] = [{ type: 'finish-step' }, { type: 'finish' }];

export const textChunks = (text: string): StreamChunk[] => [
  ...opening,
  { type: 'text-start', id: 'text-1' },
  { type: 'text-delta', id: 'text-1', delta: text },
  { type: 'text-end', id: 'text-1' },
  ...closing,
];

export const toolChunks = (toolName: string, input: unknown, output: unknown = { ok: true }): StreamChunk[] => [
  ...opening,
  { type: 'tool-input-available', toolCallId: 'call-1', toolName, input },
  { type: 'tool-output-available', toolCallId: 'call-1', output },
  ...closing,
];

export const fulfillStream = (route: Route, body: string, headers: Record<string, string> = {}): Promise<void> =>
  route.fulfill({
    status: 200,
    headers: { 'content-type': 'text/event-stream', 'x-vercel-ai-ui-message-stream': 'v1', ...headers },
    body,
  });

export const mockChat = async (
  page: Page,
  calls: AiCall[],
  respond: (route: Route, call: AiCall) => Promise<void>
): Promise<void> => {
  await page.route('**/api/chat', async (route) => respond(route, recordAiCall(calls, route.request())));
};

export const mockAi = async (
  page: Page,
  calls: AiCall[],
  path: string,
  respond: (route: Route, call: AiCall) => Promise<void>
): Promise<void> => {
  await page.route(`**${path}`, async (route) => respond(route, recordAiCall(calls, route.request())));
};

export const neverRespond = (): Promise<void> => new Promise<void>(() => undefined);

export const indexedDbNames = (page: Page): Promise<string[]> =>
  page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name ?? '').filter(Boolean).sort());

export const localStorageKeys = (page: Page): Promise<string[]> =>
  page.evaluate(() => Object.keys(localStorage).sort());

export const xssMarker = (page: Page): Promise<unknown> =>
  page.evaluate(() => (window as unknown as { __mfXss?: unknown }).__mfXss ?? null);
