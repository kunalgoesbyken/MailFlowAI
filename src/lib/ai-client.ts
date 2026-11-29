import { getValidAccessToken } from '@/services/auth';
import { AI_ERROR } from '@/lib/ai-errors';
import { recordAiCredits } from '@/lib/ai-credits-store';
import { demoHeaders, isDemoMode } from '@/features/demo/is-demo';
import { getProviderId } from '@/features/flow/account';
import { PROVIDER_HEADER } from '@/lib/identity/provider-header';

const CREDITS_PATH = '/api/ai/credits';

const credentialHeaders = async (): Promise<Record<string, string>> =>
  isDemoMode() ? demoHeaders() : { Authorization: `Bearer ${await getValidAccessToken()}` };

const identityHeaders = async (): Promise<Record<string, string>> => ({
  ...(await credentialHeaders()),
  [PROVIDER_HEADER]: getProviderId(),
});

export const aiFetch: typeof fetch = async (input, init) => {
  const headers = new Headers(init?.headers);
  for (const [name, value] of Object.entries(await identityHeaders())) headers.set(name, value);
  const response = await fetch(input, { ...init, headers });
  recordAiCredits(response.headers);
  return response;
};

export const refreshAiCredits = async (): Promise<void> => {
  try {
    await aiFetch(CREDITS_PATH);
  } catch {
    return;
  }
};

export class AiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export const isCreditsExhausted = (error: unknown): boolean =>
  error instanceof AiError && error.message === AI_ERROR.creditsExhausted;

export const aiPost = async <T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> => {
  const res = await aiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new AiError(data?.error ?? 'AI request failed', res.status);
  return data as T;
};
