import type { LanguageModelApi, LanguageModelSession, LocalAvailability, DownloadProgressEvent } from './prompt-api';

type Script = { responses: string[]; availability: LocalAvailability; contextWindow: number; tokensPerChar: number };

export type FakeModel = {
  api: LanguageModelApi;
  prompts: { input: string; responseConstraint: object | undefined }[];
  systems: string[];
  destroyed: number;
  downloads: number;
};

const DEFAULTS: Script = { responses: [], availability: 'available', contextWindow: 4096, tokensPerChar: 0.25 };

export const createFakeModel = (script: Partial<Script> = {}): FakeModel => {
  const config = { ...DEFAULTS, ...script };
  const responses = [...config.responses];
  const fake: FakeModel = { api: null as never, prompts: [], systems: [], destroyed: 0, downloads: 0 };

  const measure = async (input: string): Promise<number> => Math.ceil(input.length * config.tokensPerChar);

  fake.api = {
    availability: async () => config.availability,
    create: async ({ initialPrompts, monitor } = { expectedInputs: [], expectedOutputs: [] }) => {
      fake.systems.push(initialPrompts?.[0]?.content ?? '');
      if (monitor) {
        const target = new EventTarget();
        monitor(target as never);
        fake.downloads += 1;
        for (const loaded of [0.25, 1]) {
          const event = Object.assign(new Event('downloadprogress'), { loaded }) satisfies DownloadProgressEvent;
          target.dispatchEvent(event);
        }
      }
      const session: LanguageModelSession = {
        contextWindow: config.contextWindow,
        contextUsage: 0,
        measureContextUsage: measure,
        prompt: async (input, options) => {
          options?.signal?.throwIfAborted();
          fake.prompts.push({ input, responseConstraint: options?.responseConstraint });
          const next = responses.shift();
          if (next === undefined) throw new Error('No scripted response');
          return next;
        },
        destroy: () => {
          fake.destroyed += 1;
        },
      };
      return session;
    },
  };
  return fake;
};

export const installFakeModel = (script: Partial<Script> = {}): FakeModel => {
  const fake = createFakeModel(script);
  globalThis.LanguageModel = fake.api;
  return fake;
};

export const removeFakeModel = (): void => {
  globalThis.LanguageModel = undefined;
};
