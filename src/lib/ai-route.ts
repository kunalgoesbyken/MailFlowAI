import { createGroq } from '@ai-sdk/groq';
import { wrapLanguageModel, type LanguageModel, type LanguageModelMiddleware } from 'ai';
import {
  CHAT_LIMITS,
  DEMO_LIMITS,
  HttpError,
  authenticateGoogle,
  createIpLimiter,
  createRateLimiter,
  getClientIp,
  isRecord,
  readJsonBody,
  toErrorResponse,
} from '@/lib/chat-guard';
import { toAiHttpError } from '@/lib/ai-model';
import { GROQ_KEY_HEADER, isGroqKeyShape } from '@/lib/groq-key';
import { AI_ERROR } from '@/lib/ai-errors';
import { isDemoRequest } from '@/features/demo/is-demo';

export const AI_MODEL = 'openai/gpt-oss-120b';
const DEMO_AI_OFF = 'off';
const RATE_WINDOW_MS = 60_000;
const GLOBAL_DEMO_KEY = 'global';
const UNIDENTIFIED_DEMO_CLIENT = 'unidentified';

const checkIpLimit = createIpLimiter(CHAT_LIMITS.ipRequestsPerMinute, RATE_WINDOW_MS);
const checkUserLimit = createRateLimiter({ limit: CHAT_LIMITS.userRequestsPerMinute, windowMs: RATE_WINDOW_MS });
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

export type AiRequest = {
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
  const body = await readJsonBody(req, caller.kind === 'demo' ? DEMO_LIMITS.maxBodyBytes : CHAT_LIMITS.maxBodyBytes);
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
