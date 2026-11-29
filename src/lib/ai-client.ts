import { getValidAccessToken } from '@/services/auth';
import { GROQ_KEY_HEADER } from '@/lib/groq-key';
import { demoHeaders, demoScopedKey, isDemoMode } from '@/features/demo/is-demo';

const GROQ_KEY_STORAGE = 'mailflow_groq_key';

export const getGroqKey = (): string | null =>
  typeof window === 'undefined' ? null : localStorage.getItem(demoScopedKey(GROQ_KEY_STORAGE));

export const setGroqKey = (key: string | null): void => {
  const storageKey = demoScopedKey(GROQ_KEY_STORAGE);
  if (key) localStorage.setItem(storageKey, key);
  else localStorage.removeItem(storageKey);
};

export const aiHeaders = async (): Promise<Record<string, string>> => {
  const headers: Record<string, string> = isDemoMode()
    ? demoHeaders()
    : { Authorization: `Bearer ${await getValidAccessToken()}` };
  const key = getGroqKey();
  if (key) headers[GROQ_KEY_HEADER] = key;
  return headers;
};

export class AiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export const aiPost = async <T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> => {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await aiHeaders()) },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new AiError(data?.error ?? 'AI request failed', res.status);
  return data as T;
};
