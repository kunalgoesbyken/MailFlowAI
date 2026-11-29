import { z } from 'zod';
import { TRIAGE_CATEGORIES } from './categories';

export const triageResponseSchema = z.object({
  results: z.array(z.object({ id: z.string(), category: z.enum(TRIAGE_CATEGORIES) })),
});

export const digestResponseSchema = z.object({
  overview: z.string(),
  needsReply: z.array(z.object({ id: z.string(), action: z.string() })),
  highlights: z.array(z.object({ id: z.string(), summary: z.string() })),
});

export type TriageResponse = z.infer<typeof triageResponseSchema>;
export type TriageResult = TriageResponse['results'][number];
export type DigestResponse = z.infer<typeof digestResponseSchema>;
