import { aiPost, type AiRun } from '@/lib/ai-client';
import { createSessionCache } from '@/lib/session-cache';
import type { DigestEmailInput, TriageEmailInput } from './categories';
import { digestResponseSchema, triageResponseSchema, type DigestResponse, type TriageResult } from './schemas';

const DIGEST_CACHE_SIZE = 10;

const digestCache = createSessionCache<DigestResponse>(DIGEST_CACHE_SIZE);

const digestKey = (emails: DigestEmailInput[]): string => JSON.stringify(emails);

export const classifyEmails = async (emails: TriageEmailInput[], run: AiRun): Promise<TriageResult[]> =>
  (await aiPost('/api/ai/triage', { emails }, undefined, triageResponseSchema, run)).results;

export const fetchDigest = async (emails: DigestEmailInput[], signal?: AbortSignal): Promise<DigestResponse> => {
  const key = digestKey(emails);
  const cached = digestCache.get(key);
  if (cached) return cached;
  const digest = await aiPost('/api/ai/digest', { emails }, signal, digestResponseSchema);
  digestCache.set(key, digest);
  return digest;
};
