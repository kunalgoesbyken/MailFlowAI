import { aiPost } from '@/lib/ai-client';
import type { DigestEmailInput, TriageEmailInput } from './categories';
import { digestResponseSchema, triageResponseSchema, type DigestResponse, type TriageResult } from './schemas';

export const classifyEmails = async (emails: TriageEmailInput[]): Promise<TriageResult[]> =>
  (await aiPost('/api/ai/triage', { emails }, undefined, triageResponseSchema)).results;

export const fetchDigest = (emails: DigestEmailInput[], signal?: AbortSignal): Promise<DigestResponse> =>
  aiPost('/api/ai/digest', { emails }, signal, digestResponseSchema);
