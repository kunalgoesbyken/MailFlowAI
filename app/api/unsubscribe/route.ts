import {
  HttpError,
  authenticateGoogle,
  createRateLimiter,
  getClientIp,
  readJsonBody,
  toErrorResponse,
} from '@/lib/chat-guard';
import {
  UnreachableError,
  UnsafeUrlError,
  defaultDeps,
  postOneClick,
} from '@/features/cleanup/server/safe-post';

export const runtime = 'nodejs';

const MAX_BODY_BYTES = 4 * 1024;
const checkIpLimit = createRateLimiter({ limit: 60, windowMs: 60_000 });
const checkUserLimit = createRateLimiter({ limit: 30, windowMs: 60_000 });

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (ip) checkIpLimit(ip);
    const subject = await authenticateGoogle(req);
    checkUserLimit(subject);

    const body = await readJsonBody(req, MAX_BODY_BYTES);
    const url = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).url : undefined;

    const { status } = await postOneClick(url, defaultDeps);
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
