import { createGroq } from '@ai-sdk/groq';
import {
  CHAT_LIMITS,
  HttpError,
  authenticateGoogle,
  createRateLimiter,
  getClientIp,
  readJsonBody,
  toErrorResponse,
} from '@/lib/chat-guard';

export const AI_MODEL = 'openai/gpt-oss-120b';
const GROQ_KEY_HEADER = 'x-groq-key';
const GROQ_KEY_PREFIX = 'gsk_';
const GROQ_KEY_MAX_LENGTH = 200;
const BEARER_PREFIX = 'Bearer ';

const checkIpLimit = createRateLimiter({ limit: CHAT_LIMITS.ipRequestsPerMinute, windowMs: 60_000 });
const checkUserLimit = createRateLimiter({ limit: CHAT_LIMITS.userRequestsPerMinute, windowMs: 60_000 });

export type AiRequest = {
  subject: string;
  accessToken: string;
  body: Record<string, unknown>;
  model: ReturnType<ReturnType<typeof createGroq>>;
};

const readGroqKey = (req: Request): string | undefined => {
  const key = req.headers.get(GROQ_KEY_HEADER);
  if (!key) return process.env.GROQ_API_KEY;
  if (key.length > GROQ_KEY_MAX_LENGTH || !key.startsWith(GROQ_KEY_PREFIX)) {
    throw new HttpError(400, 'Invalid Groq key');
  }
  return key;
};

export const aiRoute =
  (handler: (request: AiRequest) => Promise<Response>) =>
  async (req: Request): Promise<Response> => {
    try {
      checkIpLimit(getClientIp(req));
      const subject = await authenticateGoogle(req);
      checkUserLimit(subject);

      const accessToken = (req.headers.get('authorization') ?? '').slice(BEARER_PREFIX.length);
      const apiKey = readGroqKey(req);
      if (!apiKey) throw new HttpError(500, 'AI is not configured');

      const body = await readJsonBody(req, CHAT_LIMITS.maxBodyBytes);
      if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new HttpError(400, 'Invalid request body');
      }

      const model = createGroq({ apiKey })(AI_MODEL);
      return await handler({ subject, accessToken, body: body as Record<string, unknown>, model });
    } catch (error) {
      if (error instanceof HttpError) return toErrorResponse(error);
      console.error('AI route error:', error instanceof Error ? error.name : 'unknown');
      return Response.json({ error: 'AI request failed' }, { status: 500 });
    }
  };
