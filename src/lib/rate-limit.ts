import { HttpError } from './errors';
import { SECOND_MS } from './time';

const MAX_LIMITER_KEYS = 10000;
const SHARED_BUCKET_KEY = 'unidentified';
const SHARED_BUCKET_FACTOR = 10;

type RateLimiterOptions = { limit: number; windowMs: number };

export const createRateLimiter = ({ limit, windowMs }: RateLimiterOptions) => {
  const hits = new Map<string, number[]>();

  return (key: string, now: number = Date.now()): void => {
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

    if (recent.length >= limit) {
      hits.set(key, recent);
      const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - now) / SECOND_MS));
      throw new HttpError(429, 'Too many requests', { 'Retry-After': String(retryAfter) });
    }

    recent.push(now);
    hits.delete(key);
    hits.set(key, recent);

    for (const oldest of hits.keys()) {
      if (hits.size <= MAX_LIMITER_KEYS) break;
      hits.delete(oldest);
    }
  };
};

const trustedProxyHops = (): number => {
  const hops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? '', 10);
  return Number.isInteger(hops) && hops > 0 ? hops : 0;
};

const forwardedEntries = (req: Request): string[] =>
  (req.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

export const getClientIp = (req: Request): string | null => {
  if (process.env.VERCEL) {
    return req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || null;
  }
  const hops = trustedProxyHops();
  if (!hops) return null;
  const entries = forwardedEntries(req);
  return entries[entries.length - hops] ?? null;
};

export const createIpLimiter = ({ limit, windowMs }: RateLimiterOptions) => {
  const checkIp = createRateLimiter({ limit, windowMs });
  const checkSharedBucket = createRateLimiter({ limit: limit * SHARED_BUCKET_FACTOR, windowMs });

  return (req: Request): void => {
    const ip = getClientIp(req);
    if (ip) checkIp(ip);
    else checkSharedBucket(SHARED_BUCKET_KEY);
  };
};
