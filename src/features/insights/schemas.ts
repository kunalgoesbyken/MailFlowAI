import { z } from 'zod';
import { SUGGESTION_KINDS } from './limits';

export const digestResponseSchema = z.object({
  summary: z.string(),
  suggestions: z.array(
    z.object({
      kind: z.enum(SUGGESTION_KINDS),
      senderId: z.string().nullable(),
      reason: z.string(),
    })
  ),
});

export type DigestResponse = z.infer<typeof digestResponseSchema>;

export type DigestSuggestionOutput = DigestResponse['suggestions'][number];
