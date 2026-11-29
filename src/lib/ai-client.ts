import { getValidAccessToken } from '@/services/auth';
import { z } from 'zod';
import { AI_ERROR } from '@/lib/ai-errors';
import { AiError } from '@/lib/errors';
import { recordAiCredits } from '@/lib/ai-credits-store';
import { demoHeaders, isDemoMode } from '@/features/demo/is-demo';
import { getProviderId } from '@/features/flow/account';
import { PROVIDER_HEADER } from '@/lib/identity/provider-header';

const CREDITS_PATH = '/api/ai/credits';
const AI_REQUEST_FAILED = 'AI request failed';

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

export { AiError } from '@/lib/errors';

export const isCreditsExhausted = (error: unknown): boolean =>
  error instanceof AiError && error.message === AI_ERROR.creditsExhausted;

const errorBodySchema = z.object({ error: z.string() });

export const aiPost = async <T>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
  schema?: z.ZodType<T, z.ZodTypeDef, unknown>
): Promise<T> => {
  const res = await aiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new AiError(errorBodySchema.safeParse(data).data?.error ?? AI_REQUEST_FAILED, res.status);
  if (!schema) return data as T;
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new AiError(AI_REQUEST_FAILED, res.status);
  return parsed.data;
};
