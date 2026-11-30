import { z } from 'zod';

export const coldResponseSchema = z.object({
  verdicts: z.array(z.object({ id: z.string(), cold: z.boolean(), reason: z.string() })),
});
