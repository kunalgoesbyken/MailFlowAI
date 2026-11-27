import { createGroq } from '@ai-sdk/groq';
import { wrapLanguageModel, type LanguageModelMiddleware } from 'ai';
import {
  CHAT_LIMITS,
  DEMO_LIMITS,
  HttpError,
  authenticateGoogle,
  createRateLimiter,
  getClientIp,
  readJsonBody,
  toErrorResponse,
} from '@/lib/chat-guard';
import { GROQ_KEY_HEADER, isGroqKeyShape } from '@/lib/groq-key';
import { CHAT_ERROR } from '@/features/assistant/chat-errors';
import { isDemoRequest } from '@/features/demo/is-demo';

export const AI_MODEL = 'openai/gpt-oss-120b';
const BEARER_PREFIX = 'Bearer ';
const DEMO_AI_OFF = 'off';

const checkIpLimit = createRateLimiter({ limit: CHAT_LIMITS.ipRequestsPerMinute, windowMs: 60_000 });
const checkUserLimit = createRateLimiter({ limit: CHAT_LIMITS.userRequestsPerMinute, windowMs: 60_000 });
const checkDemoLimit = createRateLimiter({ limit: DEMO_LIMITS.requestsPerWindow, windowMs: DEMO_LIMITS.windowMs });
const checkGlobalDemoLimit = createRateLimiter({ limit: DEMO_LIMITS.globalRequestsPerWindow, windowMs: DEMO_LIMITS.windowMs });
const GLOBAL_DEMO_KEY = 'global';
const UNIDENTIFIED_DEMO_CLIENT = 'unidentified';

const capOutputTokens: LanguageModelMiddleware = {
  specificationVersion: 'v3',
  transformParams: async ({ params }) => ({
    ...params,
    maxOutputTokens: Math.min(params.maxOutputTokens ?? DEMO_LIMITS.maxOutputTokens, DEMO_LIMITS.maxOutputTokens),
  }),
};

export type AiRequest = {
  subject: string;
  accessToken: string;
  demo: boolean;
  body: Record<string, unknown>;
  model: ReturnType<typeof wrapLanguageModel>;
};

const readOwnGroqKey = (req: Request): string | undefined => {
  const key = req.headers.get(GROQ_KEY_HEADER);
  if (!key) return undefined;
  if (!isGroqKeyShape(key)) throw new HttpError(400, 'Invalid Groq key');
  return key;
};

const authorizeDemo = (ip: string, ownKey: string | undefined): void => {
  if (ownKey) return;
  if (process.env.MAILFLOW_DEMO_AI === DEMO_AI_OFF) throw new HttpError(403, CHAT_ERROR.demoKeyRequired);
  try {
    checkDemoLimit(ip);
    checkGlobalDemoLimit(GLOBAL_DEMO_KEY);
  } catch (error) {
    if (error instanceof HttpError) throw new HttpError(error.status, CHAT_ERROR.demoLimited, error.headers);
    throw error;
  }
};

export const aiRoute =
  (handler: (request: AiRequest) => Promise<Response>) =>
  async (req: Request): Promise<Response> => {
    try {
      const ip = getClientIp(req);
      if (ip) checkIpLimit(ip);
      const demo = isDemoRequest(req);
      const ownKey = readOwnGroqKey(req);

      let subject: string;
      if (demo) {
        const demoKey = ip ?? UNIDENTIFIED_DEMO_CLIENT;
        authorizeDemo(demoKey, ownKey);
        subject = `demo:${demoKey}`;
      } else {
        subject = await authenticateGoogle(req);
        checkUserLimit(subject);
      }

      const accessToken = demo ? '' : (req.headers.get('authorization') ?? '').slice(BEARER_PREFIX.length);
      const apiKey = ownKey ?? process.env.GROQ_API_KEY;
      if (!apiKey) {
        throw demo ? new HttpError(403, CHAT_ERROR.demoKeyRequired) : new HttpError(500, 'AI is not configured');
      }

      const body = await readJsonBody(req, demo ? DEMO_LIMITS.maxBodyBytes : CHAT_LIMITS.maxBodyBytes);
      if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new HttpError(400, 'Invalid request body');
      }

      const base = createGroq({ apiKey })(AI_MODEL);
      const model = demo ? wrapLanguageModel({ model: base, middleware: capOutputTokens }) : base;
      return await handler({ subject, accessToken, demo, body: body as Record<string, unknown>, model });
    } catch (error) {
      if (error instanceof HttpError) return toErrorResponse(error);
      console.error('AI route error:', error instanceof Error ? error.name : 'unknown');
      return Response.json({ error: 'AI request failed' }, { status: 500 });
    }
  };
