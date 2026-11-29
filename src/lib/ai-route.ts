import { createGroq } from '@ai-sdk/groq';
import { z } from 'zod';
import { wrapLanguageModel, type LanguageModel, type LanguageModelMiddleware } from 'ai';
import { HttpError } from '@/lib/errors';
import { toErrorResponse } from '@/lib/http-error';
import { isRecord, readJsonBody } from '@/lib/json-body';
import { createIpLimiter, createRateLimiter, getClientIp } from '@/lib/rate-limit';
import { isUpstreamFailure, toAiHttpError } from '@/lib/ai-model';
import { AI_MODEL } from '@/lib/groq';
import { AI_ERROR } from '@/lib/ai-errors';
import { MINUTE_MS } from '@/lib/time';
import { AI_RUN_HEADER } from '@/lib/ai-credit-headers';
import { createCreditLedger, creditHeaders, readDailyCredits, type CreditReservation } from '@/lib/ai-credits';
import { isDemoRequest } from '@/features/demo/is-demo';

const RATE_WINDOW_MS = MINUTE_MS;

const AI_ROUTE_LIMITS = {
  maxBodyBytes: 64 * 1024,
  ipRequestsPerMinute: 60,
} as const;

export const GLOBAL_LIMITS = {
  globalRequestsPerWindow: 200,
  windowMs: 10 * MINUTE_MS,
  maxOutputTokens: 1024,
} as const;

const AI_OFF = 'off';
const GLOBAL_KEY = 'global';
const UNIDENTIFIED_CLIENT = 'unidentified';

const checkIpLimit = createIpLimiter({ limit: AI_ROUTE_LIMITS.ipRequestsPerMinute, windowMs: RATE_WINDOW_MS });
const checkGlobalLimit = createRateLimiter({ limit: GLOBAL_LIMITS.globalRequestsPerWindow, windowMs: GLOBAL_LIMITS.windowMs });
const creditLedger = createCreditLedger();

export const capOutputTokens: LanguageModelMiddleware = {
  specificationVersion: 'v3',
  transformParams: async ({ params }) => ({
    ...params,
    maxOutputTokens: Math.min(params.maxOutputTokens ?? GLOBAL_LIMITS.maxOutputTokens, GLOBAL_LIMITS.maxOutputTokens),
  }),
};

export type AiCaller = { kind: 'demo' | 'user'; client: string };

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

const identifyCaller = (req: Request): AiCaller => ({
  kind: isDemoRequest(req) ? 'demo' : 'user',
  client: getClientIp(req) ?? UNIDENTIFIED_CLIENT,
});

const isSwitchedOff = (): boolean => process.env.MAILFLOW_AI === AI_OFF || process.env.MAILFLOW_DEMO_AI === AI_OFF;

const authorizeCaller = (caller: AiCaller, typedFields: readonly string[] | undefined): void => {
  if (caller.kind === 'user' && !typedFields) throw new HttpError(403, AI_ERROR.deviceOnly);
  if (isSwitchedOff()) throw new HttpError(403, caller.kind === 'demo' ? AI_ERROR.demoOff : AI_ERROR.aiOff);
  checkGlobalLimit(GLOBAL_KEY);
};

const assertTypedBody = (caller: AiCaller, body: Record<string, unknown>, typedFields: readonly string[] | undefined): void => {
  if (caller.kind === 'demo' || !typedFields) return;
  if (Object.keys(body).some((field) => !typedFields.includes(field))) throw new HttpError(400, AI_ERROR.mailRejected);
};

const readRunId = (req: Request): string | null => {
  const parsed = z.string().uuid().safeParse(req.headers.get(AI_RUN_HEADER));
  return parsed.success ? parsed.data : null;
};

const readBody = async (req: Request): Promise<Record<string, unknown>> => {
  const body = await readJsonBody(req, AI_ROUTE_LIMITS.maxBodyBytes);
  if (!isRecord(body)) throw new HttpError(400, 'Invalid request body');
  return body;
};

const createModel = (apiKey: string): LanguageModel =>
  wrapLanguageModel({ model: createGroq({ apiKey })(AI_MODEL), middleware: capOutputTokens });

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

type AiRouteOptions = { maxRunCalls?: number; typedFields?: readonly string[] };

export const aiRoute =
  (handler: (request: AiRequest) => Promise<Response>, { maxRunCalls, typedFields }: AiRouteOptions = {}) =>
  async (req: Request): Promise<Response> => {
    try {
      checkIpLimit(req);
      const apiKey = requireApiKey();
      const caller = identifyCaller(req);
      authorizeCaller(caller, typedFields);
      const body = await readBody(req);
      assertTypedBody(caller, body, typedFields);
      const reservation = creditLedger.reserve(caller.client, readDailyCredits(), { runId: readRunId(req), maxRunCalls });
      return await runWithCredits(reservation, () =>
        handler({ caller, body, model: createModel(apiKey), refundCredit: reservation.refund })
      );
    } catch (error) {
      return failureResponse(error, null);
    }
  };

export const creditsRoute = async (req: Request): Promise<Response> => {
  try {
    checkIpLimit(req);
    const status = creditLedger.peek(identifyCaller(req).client, readDailyCredits());
    return Response.json(
      { limit: status.limit, remaining: status.remaining, resetAt: status.resetAt.toISOString() },
      { headers: creditHeaders(status) }
    );
  } catch (error) {
    return failureResponse(error, null);
  }
};
