import { getValidAccessToken } from '@/services/auth';
import { GROQ_KEY_HEADER } from '@/lib/groq-key';

const GROQ_KEY_STORAGE = 'mailflow_groq_key';

export const getGroqKey = (): string | null =>
  typeof window === 'undefined' ? null : localStorage.getItem(GROQ_KEY_STORAGE);

export const setGroqKey = (key: string | null): void => {
  if (key) localStorage.setItem(GROQ_KEY_STORAGE, key);
  else localStorage.removeItem(GROQ_KEY_STORAGE);
};

export const aiHeaders = async (): Promise<Record<string, string>> => {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${await getValidAccessToken()}`,
  };
  const key = getGroqKey();
  if (key) headers[GROQ_KEY_HEADER] = key;
  return headers;
};

export const aiPost = async <T>(path: string, body: unknown): Promise<T> => {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await aiHeaders()) },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? 'AI request failed');
  return data as T;
};
