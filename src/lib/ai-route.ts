import { createGroq } from '@ai-sdk/groq';
import { z } from 'zod';
import { wrapLanguageModel, type LanguageModel, type LanguageModelMiddleware } from 'ai';
import { HttpError } from '@/lib/errors';
import { toErrorResponse } from '@/lib/http-error';
import { isRecord, readJsonBody } from '@/lib/json-body';
import { createIpLimiter, createRateLimiter, getClientIp } from '@/lib/rate-limit';
import { authenticateRequest } from '@/lib/identity';
import { isUpstreamFailure, toAiHttpError } from '@/lib/ai-model';
import { AI_MODEL } from '@/lib/groq';
import { AI_ERROR } from '@/lib/ai-errors';
import { MINUTE_MS } from '@/lib/time';
import { AI_RUN_HEADER } from '@/lib/ai-credit-headers';
import { createCreditLedger, creditHeaders, readDailyCredits, type CreditReservation } from '@/lib/ai-credits';
import { isDemoRequest } from '@/features/demo/is-demo';
import type { ProviderId } from '@/services/mail/provider-id';

const RATE_WINDOW_MS = MINUTE_MS;

const AI_ROUTE_LIMITS = {
  maxBodyBytes: 192 * 1024,
  ipRequestsPerMinute: 60,
  userRequestsPerMinute: 20,
} as const;

const DEMO_LIMITS = {
  globalRequestsPerWindow: 200,
  windowMs: 10 * MINUTE_MS,
  maxBodyBytes: 64 * 1024,
  maxOutputTokens: 1024,
} as const;

const DEMO_AI_OFF = 'off';
const GLOBAL_DEMO_KEY = 'global';
const UNIDENTIFIED_DEMO_CLIENT = 'unidentified';

const checkIpLimit = createIpLimiter({ limit: AI_ROUTE_LIMITS.ipRequestsPerMinute, windowMs: RATE_WINDOW_MS });
const checkUserLimit = createRateLimiter({ limit: AI_ROUTE_LIMITS.userRequestsPerMinute, windowMs: RATE_WINDOW_MS });
const checkGlobalDemoLimit = createRateLimiter({ limit: DEMO_LIMITS.globalRequestsPerWindow, windowMs: DEMO_LIMITS.windowMs });
const creditLedger = createCreditLedger();

const capOutputTokens: LanguageModelMiddleware = {
  specificationVersion: 'v3',
  transformParams: async ({ params }) => ({
    ...params,
    maxOutputTokens: Math.min(params.maxOutputTokens ?? DEMO_LIMITS.maxOutputTokens, DEMO_LIMITS.maxOutputTokens),
  }),
};

export type AiCaller =
  | { kind: 'demo'; client: string }
  | { kind: 'user'; subject: string; accessToken: string; provider: ProviderId };

type AiRequest = {
  caller: AiCaller;
  body: Record<string, unknown>;
  model: LanguageModel;
  refundCredit: () => void;
};

const requireApiKey = (): string => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new HttpError(503, AI_ERROR.notConfigured);
  return apiKey;
};

const identifyCaller = async (req: Request): Promise<AiCaller> => {
  if (isDemoRequest(req)) return { kind: 'demo', client: getClientIp(req) ?? UNIDENTIFIED_DEMO_CLIENT };
  const { subject, accessToken, provider } = await authenticateRequest(req);
  checkUserLimit(subject);
  return { kind: 'user', subject, accessToken, provider };
};

const authorizeCaller = (caller: AiCaller): void => {
  if (caller.kind !== 'demo') return;
  if (process.env.MAILFLOW_DEMO_AI === DEMO_AI_OFF) throw new HttpError(403, AI_ERROR.demoOff);
  checkGlobalDemoLimit(GLOBAL_DEMO_KEY);
};

const creditKey = (caller: AiCaller): string => (caller.kind === 'demo' ? `demo:${caller.client}` : caller.subject);

const readRunId = (req: Request): string | null => {
  const parsed = z.string().uuid().safeParse(req.headers.get(AI_RUN_HEADER));
  return parsed.success ? parsed.data : null;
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

const toHttpError = (error: unknown): HttpError => {
  const httpError = toAiHttpError(error);
  if (httpError) return httpError;
  console.error('AI route error:', error instanceof Error ? error.name : 'unknown');
  return new HttpError(500, 'AI request failed');
};

const withCredits = (response: Response, reservation: CreditReservation | null): Response => {
  if (!reservation) return response;
  for (const [name, value] of Object.entries(creditHeaders(reservation.status()))) response.headers.set(name, value);
  const runId = reservation.runId();
  if (runId) response.headers.set(AI_RUN_HEADER, runId);
  return response;
};

const failureResponse = (error: unknown, reservation: CreditReservation | null): Response => {
  const httpError = toHttpError(error);
  if (isUpstreamFailure(httpError)) reservation?.refund();
  return withCredits(toErrorResponse(httpError), reservation);
};

const runWithCredits = async (reservation: CreditReservation, run: () => Promise<Response>): Promise<Response> => {
  try {
    const response = await run();
    reservation.confirm();
    return withCredits(response, reservation);
  } catch (error) {
    return failureResponse(error, reservation);
  }
};

type AiRouteOptions = { maxRunCalls?: number };

export const aiRoute =
  (handler: (request: AiRequest) => Promise<Response>, { maxRunCalls }: AiRouteOptions = {}) =>
  async (req: Request): Promise<Response> => {
    try {
      checkIpLimit(req);
      const apiKey = requireApiKey();
      const caller = await identifyCaller(req);
      authorizeCaller(caller);
      const body = await readBody(req, caller);
      const reservation = creditLedger.reserve(creditKey(caller), readDailyCredits(), { runId: readRunId(req), maxRunCalls });
      return await runWithCredits(reservation, () =>
        handler({ caller, body, model: createModel(caller, apiKey), refundCredit: reservation.refund })
      );
    } catch (error) {
      return failureResponse(error, null);
    }
  };

export const creditsRoute = async (req: Request): Promise<Response> => {
  try {
    checkIpLimit(req);
    const caller = await identifyCaller(req);
    const status = creditLedger.peek(creditKey(caller), readDailyCredits());
    return Response.json(
      { limit: status.limit, remaining: status.remaining, resetAt: status.resetAt.toISOString() },
      { headers: creditHeaders(status) }
    );
  } catch (error) {
    return failureResponse(error, null);
  }
};
