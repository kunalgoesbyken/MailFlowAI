import { z } from 'zod';
import { HttpError } from '@/lib/errors';
import { toErrorResponse } from '@/lib/http-error';
import { readJsonBody } from '@/lib/json-body';
import { MINUTE_MS } from '@/lib/time';
import { createIpLimiter, createRateLimiter } from '@/lib/rate-limit';
import { authenticateRequest } from '@/lib/identity';
import {
  UnreachableError,
  UnsafeUrlError,
  defaultDeps,
  postOneClick,
} from '@/features/cleanup/server/safe-post';

export const runtime = 'nodejs';

const MAX_BODY_BYTES = 4 * 1024;
const RATE_WINDOW_MS = MINUTE_MS;
const IP_REQUESTS_PER_MINUTE = 60;
const USER_REQUESTS_PER_MINUTE = 30;
const checkIpLimit = createIpLimiter({ limit: IP_REQUESTS_PER_MINUTE, windowMs: RATE_WINDOW_MS });
const checkUserLimit = createRateLimiter({ limit: USER_REQUESTS_PER_MINUTE, windowMs: RATE_WINDOW_MS });
const requestSchema = z.object({ url: z.string() });

export async function POST(req: Request) {
  try {
    checkIpLimit(req);
    const { subject } = await authenticateRequest(req);
    checkUserLimit(subject);

    const parsed = requestSchema.safeParse(await readJsonBody(req, MAX_BODY_BYTES));
    if (!parsed.success) throw new HttpError(400, 'Invalid request');

    const { status } = await postOneClick(parsed.data.url, defaultDeps);
    return Response.json({ ok: status >= 200 && status < 300, status });
  } catch (error) {
    if (error instanceof HttpError) return toErrorResponse(error);
    if (error instanceof UnsafeUrlError) {
      return Response.json({ error: 'This unsubscribe link is not allowed' }, { status: 400 });
    }
    if (error instanceof UnreachableError) {
      return Response.json({ error: 'Could not reach the sender' }, { status: 502 });
    }
    console.error('Unsubscribe error:', error instanceof Error ? error.name : 'unknown');
    return Response.json({ error: 'Unsubscribe failed' }, { status: 500 });
  }
}
