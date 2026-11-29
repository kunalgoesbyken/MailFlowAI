import type { z } from 'zod';
import { aiPost } from '@/lib/ai-client';
import type { DigestEmailInput, TriageEmailInput } from './categories';
import { digestResponseSchema, triageResponseSchema, type DigestResponse, type TriageResult } from './schemas';

const UNEXPECTED_REPLY = 'The AI sent back a reply MailFlow cannot read. Try again.';

const parseReply = <T>(schema: z.ZodType<T>, reply: unknown): T => {
  const parsed = schema.safeParse(reply);
  if (!parsed.success) throw new Error(UNEXPECTED_REPLY);
  return parsed.data;
};

export const classifyEmails = async (emails: TriageEmailInput[]): Promise<TriageResult[]> =>
  parseReply(triageResponseSchema, await aiPost<unknown>('/api/ai/triage', { emails })).results;

export const fetchDigest = async (emails: DigestEmailInput[]): Promise<DigestResponse> =>
  parseReply(digestResponseSchema, await aiPost<unknown>('/api/ai/digest', { emails }));
