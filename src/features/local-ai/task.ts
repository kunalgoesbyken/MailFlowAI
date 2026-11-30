import type { z } from 'zod';
import { aiPost, type AiRun } from '@/lib/ai-client';
import { isDemoMode } from '@/features/demo/is-demo';
import { ensureLocalAiReady, settleLocalAiStatus } from './store';

export type AiTask<Request, Response> = {
  path: string;
  response: z.ZodType<Response, z.ZodTypeDef, unknown>;
  local: (request: Request, signal?: AbortSignal) => Promise<Response>;
  serverBody?: (request: Request) => unknown;
};

type CallOptions = { signal?: AbortSignal; run?: AiRun };

export const callAi = async <Request, Response>(
  task: AiTask<Request, Response>,
  request: Request,
  { signal, run }: CallOptions = {}
): Promise<Response> => {
  if (isDemoMode()) return aiPost(task.path, request, signal, task.response, run);
  const status = await settleLocalAiStatus();
  if (status !== 'ready' && task.serverBody) return aiPost(task.path, task.serverBody(request), signal, task.response, run);
  await ensureLocalAiReady();
  return task.local(request, signal);
};
