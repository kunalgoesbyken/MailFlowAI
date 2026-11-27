import { createHash } from 'node:crypto';
import type { UIMessage } from 'ai';
import { INVISIBLE_CHARS, truncateText } from '@/lib/prompt';

export const CHAT_LIMITS = {
  maxBodyBytes: 192 * 1024,
  maxMessages: 40,
  maxPartsPerMessage: 48,
  maxTextChars: 4000,
  maxContextBytes: 16 * 1024,
  maxRecentEmails: 10,
  maxSteps: 5,
  maxOutputTokens: 1024,
  userRequestsPerMinute: 20,
  ipRequestsPerMinute: 60,
  unidentifiedRequestsPerMinute: 600,
} as const;

export const DEMO_LIMITS = {
  requestsPerWindow: 20,
  globalRequestsPerWindow: 200,
  windowMs: 10 * 60 * 1000,
  maxBodyBytes: 64 * 1024,
  maxMessages: 16,
  maxSteps: 3,
  maxOutputTokens: 1024,
} as const;

const TOKEN_INFO_URL = 'https://oauth2.googleapis.com/tokeninfo';
const GMAIL_PROFILE_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/profile';
const GOOGLE_TIMEOUT_MS = 5000;
const MAX_TOKEN_CHARS = 2048;
const TOKEN_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_TOKEN_CACHE = 1000;
const MAX_LIMITER_KEYS = 10000;
const VIEWS = ['inbox', 'sent', 'compose', 'detail', 'drafts'];

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers?: Record<string, string>
  ) {
    super(message);
  }
}

export const toErrorResponse = (error: HttpError): Response =>
  Response.json({ error: error.message }, { status: error.status, headers: error.headers });

type RateLimiterOptions = { limit: number; windowMs: number };

export const createRateLimiter = ({ limit, windowMs }: RateLimiterOptions) => {
  const hits = new Map<string, number[]>();

  return (key: string, now: number = Date.now()): void => {
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

    if (recent.length >= limit) {
      hits.set(key, recent);
      const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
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

const UNIDENTIFIED_KEY = 'unidentified';

const trustedProxyHops = (): number => {
  const hops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? '', 10);
  return Number.isInteger(hops) && hops > 0 ? hops : 0;
};

const forwardedEntries = (req: Request): string[] =>
  (req.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

export const createIpLimiter = (limit: number, windowMs: number) => {
  const checkIp = createRateLimiter({ limit, windowMs });
  const checkUnidentified = createRateLimiter({
    limit: limit * (CHAT_LIMITS.unidentifiedRequestsPerMinute / CHAT_LIMITS.ipRequestsPerMinute),
    windowMs,
  });

  return (req: Request): void => {
    const ip = getClientIp(req);
    if (ip) checkIp(ip);
    else checkUnidentified(UNIDENTIFIED_KEY);
  };
};

export const getClientIp = (req: Request): string | null => {
  if (process.env.VERCEL) {
    return req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || null;
  }
  const hops = trustedProxyHops();
  if (!hops) return null;
  const entries = forwardedEntries(req);
  return entries[entries.length - hops] ?? null;
};

type Verified = { subject: string; ttlMs: number };

const tokenCache = new Map<string, { subject: string; expiresAt: number }>();

const googleFetch = async (url: string, init: RequestInit): Promise<Response> => {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS) });
  if (response.status >= 500 || response.status === 429) {
    throw new HttpError(503, 'Unable to verify credentials');
  }
  return response;
};

const invalidToken = (): HttpError =>
  new HttpError(401, 'Invalid or expired access token', { 'WWW-Authenticate': 'Bearer' });

const verifyWithGoogle = async (token: string, clientId: string): Promise<Verified> => {
  try {
    const info = await googleFetch(TOKEN_INFO_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ access_token: token }),
    });
    if (!info.ok) throw invalidToken();

    const claims: { aud?: unknown; expires_in?: unknown } = await info.json();
    const secondsLeft = Number(claims.expires_in);
    if (claims.aud !== clientId || !(secondsLeft > 0)) throw invalidToken();

    const profile = await googleFetch(GMAIL_PROFILE_URL, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!profile.ok) throw invalidToken();

    const { emailAddress }: { emailAddress?: unknown } = await profile.json();
    if (typeof emailAddress !== 'string' || !emailAddress) throw invalidToken();

    return {
      subject: `user:${emailAddress.toLowerCase()}`,
      ttlMs: Math.min(TOKEN_CACHE_TTL_MS, secondsLeft * 1000),
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, 'Unable to verify credentials');
  }
};

export type GoogleIdentity = { subject: string; accessToken: string };

export const authenticateGoogle = async (req: Request): Promise<GoogleIdentity> => {
  const clientId = process.env.NEXT_PUBLIC_GMAIL_CLIENT_ID;
  if (!clientId) throw new HttpError(500, 'Authentication is not configured');

  const [scheme, token, ...extra] = (req.headers.get('authorization') ?? '').split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token || extra.length > 0 || token.length > MAX_TOKEN_CHARS) {
    throw new HttpError(401, 'Missing bearer token', { 'WWW-Authenticate': 'Bearer' });
  }

  const key = createHash('sha256').update(token).digest('hex');
  const now = Date.now();
  const cached = tokenCache.get(key);
  if (cached && cached.expiresAt > now) return { subject: cached.subject, accessToken: token };

  const { subject, ttlMs } = await verifyWithGoogle(token, clientId);

  tokenCache.delete(key);
  tokenCache.set(key, { subject, expiresAt: now + ttlMs });
  for (const oldest of tokenCache.keys()) {
    if (tokenCache.size <= MAX_TOKEN_CACHE) break;
    tokenCache.delete(oldest);
  }

  return { subject, accessToken: token };
};

export const readJsonBody = async (req: Request, maxBytes: number): Promise<unknown> => {
  if (Number(req.headers.get('content-length')) > maxBytes) {
    throw new HttpError(413, 'Request body too large');
  }

  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, 'Missing request body');

  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new HttpError(413, 'Request body too large');
    }
    chunks.push(value);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const validateMessages = (messages: unknown): UIMessage[] => {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new HttpError(400, 'Missing or empty messages array');
  }
  if (messages.length > CHAT_LIMITS.maxMessages) {
    throw new HttpError(413, `Too many messages (max ${CHAT_LIMITS.maxMessages})`);
  }

  for (const message of messages) {
    if (!isRecord(message) || (message.role !== 'user' && message.role !== 'assistant')) {
      throw new HttpError(400, 'Invalid message role');
    }
    if (!Array.isArray(message.parts)) {
      throw new HttpError(400, 'Invalid message parts');
    }
    if (message.parts.length > CHAT_LIMITS.maxPartsPerMessage) {
      throw new HttpError(413, `Too many message parts (max ${CHAT_LIMITS.maxPartsPerMessage})`);
    }
    for (const part of message.parts) {
      if (!isRecord(part) || typeof part.type !== 'string') {
        throw new HttpError(400, 'Invalid message part');
      }
      if (part.type === 'text') {
        if (typeof part.text !== 'string') throw new HttpError(400, 'Invalid message text');
        if (part.text.length > CHAT_LIMITS.maxTextChars) {
          throw new HttpError(413, `Message text too long (max ${CHAT_LIMITS.maxTextChars} characters)`);
        }
      }
    }
  }

  return messages as UIMessage[];
};

export const clean = (value: unknown, max: number): string =>
  typeof value === 'string' ? truncateText(value.replace(INVISIBLE_CHARS, ' ').replace(/\s+/g, ' ').trim(), max) : '';

const cleanOrNull = (value: unknown, max: number): string | null => clean(value, max) || null;

const cleanCount = (value: unknown): number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? Math.min(value, 1_000_000) : 0;

const cleanAddress = (value: unknown): string => {
  if (typeof value === 'string') return clean(value, 200);
  if (!isRecord(value)) return '';
  const name = clean(value.name, 100);
  const email = clean(value.email, 200);
  return name ? `${name} <${email}>` : email;
};

export type ChatContextData = {
  currentView: string | null;
  selectedEmailId: string | null;
  filters: {
    query: string | null;
    sender: string | null;
    dateFrom: string | null;
    dateTo: string | null;
    isUnread: boolean | null;
  };
  userEmail: string | null;
  emailCount: { inbox: number; sent: number };
  recentEmails: { id: string; subject: string; from: string; date: string; isUnread: boolean; snippet: string }[];
  composeOpen: boolean;
};

export type ChatContext = { data: ChatContextData | null; emailIds: ReadonlySet<string> };

export const buildChatContext = (raw: unknown): ChatContext => {
  if (raw === undefined || raw === null) return { data: null, emailIds: new Set() };
  if (!isRecord(raw)) throw new HttpError(400, 'Invalid context');
  if (JSON.stringify(raw).length > CHAT_LIMITS.maxContextBytes) {
    throw new HttpError(413, `Context too large (max ${CHAT_LIMITS.maxContextBytes} bytes)`);
  }

  const recentEmails = (Array.isArray(raw.recentEmails) ? raw.recentEmails : [])
    .slice(0, CHAT_LIMITS.maxRecentEmails)
    .filter(isRecord)
    .map((email) => ({
      id: clean(email.id, 128),
      subject: clean(email.subject, 200),
      from: cleanAddress(email.from),
      date: clean(email.date, 40),
      isUnread: email.isUnread === true,
      snippet: clean(email.snippet, 200),
    }))
    .filter((email) => email.id);

  const selectedEmailId = cleanOrNull(raw.selectedEmailId, 128);
  const filters = isRecord(raw.filters) ? raw.filters : {};
  const counts = isRecord(raw.emailCount) ? raw.emailCount : {};

  const data: ChatContextData = {
    currentView: typeof raw.currentView === 'string' && VIEWS.includes(raw.currentView) ? raw.currentView : null,
    selectedEmailId,
    filters: {
      query: cleanOrNull(filters.query, 200),
      sender: cleanOrNull(filters.sender, 200),
      dateFrom: cleanOrNull(filters.dateFrom, 40),
      dateTo: cleanOrNull(filters.dateTo, 40),
      isUnread: typeof filters.isUnread === 'boolean' ? filters.isUnread : null,
    },
    userEmail: cleanOrNull(raw.userEmail, 200),
    emailCount: { inbox: cleanCount(counts.inbox), sent: cleanCount(counts.sent) },
    recentEmails,
    composeOpen: raw.composeOpen === true,
  };

  const emailIds = new Set(recentEmails.map((email) => email.id));
  if (selectedEmailId) emailIds.add(selectedEmailId);

  return { data, emailIds };
};
