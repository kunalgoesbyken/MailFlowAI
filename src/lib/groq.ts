export const AI_MODEL = 'openai/gpt-oss-120b';
export const GROQ_KEY_HEADER = 'x-groq-key';
export const GROQ_KEY_PREFIX = 'gsk_';
export const GROQ_KEY_MAX_LENGTH = 200;

export const isGroqKeyShape = (key: string): boolean =>
  key.length <= GROQ_KEY_MAX_LENGTH && key.startsWith(GROQ_KEY_PREFIX);
