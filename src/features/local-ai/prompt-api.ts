export type LocalAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

type LanguageSpec = { type: 'text'; languages: string[] };

export type SessionOptions = { expectedInputs: LanguageSpec[]; expectedOutputs: LanguageSpec[] };

export type DownloadProgressEvent = Event & { loaded: number };

export type DownloadMonitor = {
  addEventListener: (type: 'downloadprogress', listener: (event: DownloadProgressEvent) => void) => void;
};

type PromptOptions = { responseConstraint?: object; signal?: AbortSignal };

export type LanguageModelSession = {
  prompt: (input: string, options?: PromptOptions) => Promise<string>;
  measureContextUsage?: (input: string, options?: PromptOptions) => Promise<number>;
  measureInputUsage?: (input: string, options?: PromptOptions) => Promise<number>;
  contextWindow?: number;
  contextUsage?: number;
  inputQuota?: number;
  inputUsage?: number;
  destroy: () => void;
};

export type CreateOptions = SessionOptions & {
  initialPrompts?: { role: 'system'; content: string }[];
  monitor?: (monitor: DownloadMonitor) => void;
};

export type LanguageModelApi = {
  availability: (options?: SessionOptions) => Promise<LocalAvailability>;
  create: (options?: CreateOptions) => Promise<LanguageModelSession>;
};

declare global {
  var LanguageModel: LanguageModelApi | undefined;
}
