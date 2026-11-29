import type { AiRun } from '@/lib/ai-client';
import { createSessionCache } from '@/lib/session-cache';
import { callAi } from '@/features/local-ai/task';
import type { DigestEmailInput, TriageEmailInput } from './categories';
import { digestTask, triageTask } from './local';
import type { DigestResponse, TriageResult } from './schemas';

const DIGEST_CACHE_SIZE = 10;

const digestCache = createSessionCache<DigestResponse>(DIGEST_CACHE_SIZE);

const digestKey = (emails: DigestEmailInput[]): string => JSON.stringify(emails);

export const classifyEmails = async (emails: TriageEmailInput[], run: AiRun, signal?: AbortSignal): Promise<TriageResult[]> =>
  (await callAi(triageTask, { emails }, { run, signal })).results;

export const fetchDigest = async (emails: DigestEmailInput[], signal?: AbortSignal): Promise<DigestResponse> => {
  const key = digestKey(emails);
  const cached = digestCache.get(key);
  if (cached) return cached;
  const digest = await callAi(digestTask, { emails }, { signal });
  digestCache.set(key, digest);
  return digest;
};
