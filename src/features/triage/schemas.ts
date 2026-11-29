import { z } from 'zod';
import { TRIAGE_CATEGORIES } from './categories';

export const triageResponseSchema = z.object({
  results: z.array(z.object({ id: z.string(), category: z.enum(TRIAGE_CATEGORIES) })),
});

export const triageModelSchema = z.object({
  results: z.array(z.object({ id: z.number().int(), category: z.enum(TRIAGE_CATEGORIES) })),
});

export const digestModelSchema = z.object({
  overview: z.string(),
  needsReply: z.array(z.object({ id: z.number().int(), action: z.string() })),
  highlights: z.array(z.object({ id: z.number().int(), summary: z.string() })),
});

export const digestResponseSchema = z.object({
  overview: z.string(),
  needsReply: z.array(z.object({ id: z.string(), action: z.string() })),
  highlights: z.array(z.object({ id: z.string(), summary: z.string() })),
});

export type TriageResponse = z.infer<typeof triageResponseSchema>;
export type TriageResult = TriageResponse['results'][number];
export type DigestResponse = z.infer<typeof digestResponseSchema>;
