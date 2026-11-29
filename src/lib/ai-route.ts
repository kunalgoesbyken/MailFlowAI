import { createGroq } from '@ai-sdk/groq';
import { wrapLanguageModel, type LanguageModel, type LanguageModelMiddleware } from 'ai';
import { HttpError, toErrorResponse } from '@/lib/http-error';
import { isRecord, readJsonBody } from '@/lib/json-body';
import { createIpLimiter, createRateLimiter, getClientIp } from '@/lib/rate-limit';
import { authenticateGoogle } from '@/lib/google-auth';
import { toAiHttpError } from '@/lib/ai-model';
import { AI_MODEL, GROQ_KEY_HEADER, isGroqKeyShape } from '@/lib/groq';
import { AI_ERROR } from '@/lib/ai-errors';
import { isDemoRequest } from '@/features/demo/is-demo';

const RATE_WINDOW_MS = 60_000;

const AI_ROUTE_LIMITS = {
  maxBodyBytes: 192 * 1024,
  ipRequestsPerMinute: 60,
  userRequestsPerMinute: 20,
} as const;

const DEMO_LIMITS = {
  requestsPerWindow: 20,
  globalRequestsPerWindow: 200,
  windowMs: 10 * 60 * 1000,
  maxBodyBytes: 64 * 1024,
  maxOutputTokens: 1024,
} as const;

const DEMO_AI_OFF = 'off';
const GLOBAL_DEMO_KEY = 'global';
const UNIDENTIFIED_DEMO_CLIENT = 'unidentified';

const checkIpLimit = createIpLimiter({ limit: AI_ROUTE_LIMITS.ipRequestsPerMinute, windowMs: RATE_WINDOW_MS });
const checkUserLimit = createRateLimiter({ limit: AI_ROUTE_LIMITS.userRequestsPerMinute, windowMs: RATE_WINDOW_MS });
const checkDemoLimit = createRateLimiter({ limit: DEMO_LIMITS.requestsPerWindow, windowMs: DEMO_LIMITS.windowMs });
const checkGlobalDemoLimit = createRateLimiter({ limit: DEMO_LIMITS.globalRequestsPerWindow, windowMs: DEMO_LIMITS.windowMs });

const capOutputTokens: LanguageModelMiddleware = {
  specificationVersion: 'v3',
  transformParams: async ({ params }) => ({
    ...params,
    maxOutputTokens: Math.min(params.maxOutputTokens ?? DEMO_LIMITS.maxOutputTokens, DEMO_LIMITS.maxOutputTokens),
  }),
};

export type AiCaller =
  | { kind: 'demo'; client: string }
  | { kind: 'user'; subject: string; accessToken: string };

type AiRequest = {
  caller: AiCaller;
  body: Record<string, unknown>;
  model: LanguageModel;
};

const readOwnGroqKey = (req: Request): string | undefined => {
  const key = req.headers.get(GROQ_KEY_HEADER);
  if (!key) return undefined;
  if (!isGroqKeyShape(key)) throw new HttpError(400, 'Invalid Groq key');
  return key;
};

const authorizeDemo = (client: string, ownKey: string | undefined): void => {
  if (ownKey) return;
  if (process.env.MAILFLOW_DEMO_AI === DEMO_AI_OFF) throw new HttpError(403, AI_ERROR.demoKeyRequired);
  try {
    checkDemoLimit(client);
    checkGlobalDemoLimit(GLOBAL_DEMO_KEY);
  } catch (error) {
    if (error instanceof HttpError) throw new HttpError(error.status, AI_ERROR.demoLimited, error.headers);
    throw error;
  }
};

const identifyCaller = async (req: Request, ownKey: string | undefined): Promise<AiCaller> => {
  if (isDemoRequest(req)) {
    const client = getClientIp(req) ?? UNIDENTIFIED_DEMO_CLIENT;
    authorizeDemo(client, ownKey);
    return { kind: 'demo', client };
  }
  const { subject, accessToken } = await authenticateGoogle(req);
  checkUserLimit(subject);
  return { kind: 'user', subject, accessToken };
};

const resolveApiKey = (caller: AiCaller, ownKey: string | undefined): string => {
  const apiKey = ownKey ?? process.env.GROQ_API_KEY;
  if (apiKey) return apiKey;
  throw caller.kind === 'demo'
    ? new HttpError(403, AI_ERROR.demoKeyRequired)
    : new HttpError(500, 'AI is not configured');
};

const readBody = async (req: Request, caller: AiCaller): Promise<Record<string, unknown>> => {
  const body = await readJsonBody(req, caller.kind === 'demo' ? DEMO_LIMITS.maxBodyBytes : AI_ROUTE_LIMITS.maxBodyBytes);
  if (!isRecord(body)) throw new HttpError(400, 'Invalid request body');
  return body;
};

const createModel = (caller: AiCaller, apiKey: string): LanguageModel => {
  const base = createGroq({ apiKey })(AI_MODEL);
  return caller.kind === 'demo' ? wrapLanguageModel({ model: base, middleware: capOutputTokens }) : base;
};

const toResponse = (error: unknown): Response => {
  const httpError = toAiHttpError(error);
  if (httpError) return toErrorResponse(httpError);
  console.error('AI route error:', error instanceof Error ? error.name : 'unknown');
  return Response.json({ error: 'AI request failed' }, { status: 500 });
};

export const aiRoute =
  (handler: (request: AiRequest) => Promise<Response>) =>
  async (req: Request): Promise<Response> => {
    try {
      checkIpLimit(req);
      const ownKey = readOwnGroqKey(req);
      const caller = await identifyCaller(req, ownKey);
      const apiKey = resolveApiKey(caller, ownKey);
      const body = await readBody(req, caller);
      return await handler({ caller, body, model: createModel(caller, apiKey) });
    } catch (error) {
      return toResponse(error);
    }
  };
