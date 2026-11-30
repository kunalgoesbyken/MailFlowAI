import type { Page, Request } from '@playwright/test';
import { LIVE_PATH, routeGmail, waitForInbox, type MockMailbox } from './layout/helpers';

export type ModelAvailability = 'absent' | 'unavailable' | 'downloadable' | 'downloading' | 'available';

export type ModelScript = { availability: ModelAvailability; responses?: string[]; downloadProgress?: number };

type PageModel = {
  prompts: { input: string; system: string }[];
  created: number;
  waiting: boolean;
  release: () => void;
};

const MODEL_KEY = '__localModel';
const DEFAULT_DOWNLOAD_PROGRESS = 0.4;
const CONTEXT_WINDOW = 8192;
const CHARS_PER_TOKEN = 4;

export const installLanguageModel = async (page: Page, script: ModelScript): Promise<void> => {
  await page.addInitScript(
    ({ key, config, windowSize, charsPerToken, defaultProgress }) => {
      if (config.availability === 'absent') return;
      const queue = [...(config.responses ?? [])];
      let availability = config.availability;
      const model: PageModel = { prompts: [], created: 0, waiting: false, release: () => undefined };
      Object.assign(window, { [key]: model });

      const api = {
        availability: async () => availability,
        create: async (options: { initialPrompts?: { content: string }[]; monitor?: (target: EventTarget) => void } = {}) => {
          model.created += 1;
          if (options.monitor && (availability === 'downloadable' || availability === 'downloading')) {
            availability = 'downloading';
            const target = new EventTarget();
            options.monitor(target);
            target.dispatchEvent(Object.assign(new Event('downloadprogress'), { loaded: config.downloadProgress ?? defaultProgress }));
            model.waiting = true;
            await new Promise<void>((resolve) => {
              model.release = resolve;
            });
            model.waiting = false;
            availability = 'available';
          }
          const system = options.initialPrompts?.[0]?.content ?? '';
          return {
            contextWindow: windowSize,
            contextUsage: 0,
            measureContextUsage: async (input: string) => Math.ceil(input.length / charsPerToken),
            prompt: async (input: string) => {
              model.prompts.push({ input, system });
              const next = queue.shift();
              if (next === undefined) throw new Error('No scripted model response left');
              return next;
            },
            destroy: () => undefined,
          };
        },
      };
      Object.assign(window, { LanguageModel: api });
    },
    { key: MODEL_KEY, config: script, windowSize: CONTEXT_WINDOW, charsPerToken: CHARS_PER_TOKEN, defaultProgress: DEFAULT_DOWNLOAD_PROGRESS }
  );
};

export const modelPrompts = (page: Page): Promise<PageModel['prompts']> =>
  page.evaluate((key) => (window as unknown as Record<string, PageModel>)[key]?.prompts ?? [], MODEL_KEY);

export const finishModelDownload = async (page: Page): Promise<void> => {
  await page.waitForFunction((key) => (window as unknown as Record<string, PageModel>)[key]?.waiting === true, MODEL_KEY);
  await page.evaluate((key) => (window as unknown as Record<string, PageModel>)[key].release(), MODEL_KEY);
};

export const step = (value: { tool: string; args?: Record<string, unknown>; reply?: string; show?: string[] }): string => JSON.stringify(value);

const MODIFY_PATH = /\/messages\/(batchModify|[^/]+\/modify)$/;

export type MailboxWrite = { path: string; add: string[]; remove: string[]; ids: string[] };

export const recordMailboxWrites = (page: Page): MailboxWrite[] => {
  const writes: MailboxWrite[] = [];
  page.on('request', (request: Request) => {
    const { pathname } = new URL(request.url());
    if (request.method() !== 'POST' || !MODIFY_PATH.test(pathname)) return;
    const body = (request.postDataJSON() ?? {}) as { addLabelIds?: string[]; removeLabelIds?: string[]; ids?: string[] };
    writes.push({ path: pathname, add: body.addLabelIds ?? [], remove: body.removeLabelIds ?? [], ids: body.ids ?? [] });
  });
  return writes;
};

export const openLiveMailbox = async (page: Page, mailbox: MockMailbox): Promise<void> => {
  await routeGmail(page, mailbox);
  await page.addInitScript(() => {
    sessionStorage.setItem('gmail_access_token', 'e2e-token');
    sessionStorage.setItem('gmail_token_timestamp', String(Date.now()));
  });
  await page.goto(LIVE_PATH);
  await waitForInbox(page);
};
