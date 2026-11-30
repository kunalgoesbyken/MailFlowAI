import { sessionOptions, languageModelApi } from './availability';
import { LOCAL_AI_ERROR, LocalAiError } from './errors';
import type { DownloadMonitor, LanguageModelSession } from './prompt-api';

type OpenOptions = { system: string; monitor?: (monitor: DownloadMonitor) => void };

export const openSession = async ({ system, monitor }: OpenOptions): Promise<LanguageModelSession> => {
  const api = languageModelApi();
  if (!api) throw new LocalAiError(LOCAL_AI_ERROR.unsupported);
  return api.create({ ...sessionOptions(), initialPrompts: [{ role: 'system', content: system }], monitor });
};
