import type { z } from 'zod';
import { GmailApiError } from '@/lib/errors';

export const HTTP_STATUS = {
  notFound: 404,
  conflict: 409,
} as const;

const responseError = async (action: string, res: Response): Promise<GmailApiError> => {
  const detail = await res.text().catch(() => '');
  return new GmailApiError(`Failed to ${action}: ${detail || res.statusText || res.status}`, res.status);
};

export const ensureOk = async (action: string, res: Response): Promise<Response> => {
  if (!res.ok) throw await responseError(action, res);
  return res;
};

export const readJson = async <T>(
  action: string,
  request: Response | Promise<Response>,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>
): Promise<T> => {
  const res = await ensureOk(action, await request);
  const parsed = schema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new GmailApiError(`Failed to ${action}: unexpected response from Gmail`);
  return parsed.data;
};

export const isNotFound = (error: unknown): boolean =>
  error instanceof GmailApiError && error.status === HTTP_STATUS.notFound;
