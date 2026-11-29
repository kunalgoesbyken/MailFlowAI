import ky, { type AfterResponseHook, type KyInstance, type Options } from 'ky';
import { isDemoMode } from '@/features/demo/is-demo';
import { replaceRejectedToken } from '@/services/auth';
import { GMAIL_API_BASE } from './types';

const RETRY_LIMIT = 2;
const UNAUTHORIZED = 401;
const BEARER_PREFIX = 'Bearer ';
const TOKEN_REPLACED = 'TOKEN_REPLACED';

const demoFetch = async (input: Request, init?: RequestInit): Promise<Response> => {
  const { demoFetch: answer } = await import('@/features/demo/client-mailbox');
  return answer(input, init);
};

const retryWithNewToken: AfterResponseHook = async ({ request, response, retryCount }) => {
  if (response.status !== UNAUTHORIZED || retryCount > 0 || isDemoMode()) return;
  const rejected = request.headers.get('Authorization')?.slice(BEARER_PREFIX.length) ?? '';
  const headers = new Headers(request.headers);
  headers.set('Authorization', `${BEARER_PREFIX}${await replaceRejectedToken(rejected)}`);
  return ky.retry({ request: new Request(request, { headers }), code: TOKEN_REPLACED });
};

export const gmailClient = (token: string, options: Options = {}): KyInstance =>
  ky.create({
    prefix: GMAIL_API_BASE,
    retry: { limit: RETRY_LIMIT },
    ...options,
    headers: { Authorization: `${BEARER_PREFIX}${token}` },
    hooks: { afterResponse: [retryWithNewToken] },
    fetch: isDemoMode() ? demoFetch : undefined,
  });
