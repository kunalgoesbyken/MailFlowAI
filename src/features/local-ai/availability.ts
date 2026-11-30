import { DEFAULT_OUTPUT_LANGUAGE, MODEL_LANGUAGES } from './constants';
import type { LanguageModelApi, LocalAvailability, SessionOptions } from './prompt-api';

const supportedLanguages = (): string[] => [...MODEL_LANGUAGES];

export const outputLanguage = (): string => {
  const preferred = typeof navigator === 'undefined' ? DEFAULT_OUTPUT_LANGUAGE : navigator.language.split('-')[0].toLowerCase();
  return supportedLanguages().includes(preferred) ? preferred : DEFAULT_OUTPUT_LANGUAGE;
};

export const sessionOptions = (): SessionOptions => ({
  expectedInputs: [{ type: 'text', languages: supportedLanguages() }],
  expectedOutputs: [{ type: 'text', languages: [outputLanguage()] }],
});

export const languageModelApi = (): LanguageModelApi | null => globalThis.LanguageModel ?? null;

export const detectAvailability = async (): Promise<LocalAvailability> => {
  const api = languageModelApi();
  if (!api) return 'unavailable';
  try {
    return await api.availability(sessionOptions());
  } catch {
    return 'unavailable';
  }
};
