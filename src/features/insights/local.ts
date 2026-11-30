import { z } from 'zod';
import { toPromptBlock } from '@/lib/prompt';
import { runLocal } from '@/features/local-ai/run';
import type { AiTask } from '@/features/local-ai/task';
import { INSIGHTS_SYSTEM_PROMPT } from './prompt';
import { digestResponseSchema } from './schemas';
import { parseDigestRequest, sanitizeDigest } from './server';
import type { DigestRequest } from './types';

const localDigest = async (request: DigestRequest, signal?: AbortSignal): Promise<unknown> => {
  const known = parseDigestRequest(request);
  const digest = await runLocal({
    system: INSIGHTS_SYSTEM_PROMPT,
    schema: digestResponseSchema,
    prompt: toPromptBlock('stats', known),
    signal,
  });
  return sanitizeDigest(digest, known);
};

export const insightsTask: AiTask<DigestRequest, unknown> = {
  path: '/api/ai/insights',
  response: z.unknown(),
  local: localDigest,
};
