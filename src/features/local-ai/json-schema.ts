import { zodSchema } from 'ai';
import type { z } from 'zod';

const DRAFT_KEY = '$schema';

export const toResponseConstraint = (schema: z.ZodTypeAny): Record<string, unknown> => {
  const constraint = { ...(zodSchema(schema).jsonSchema as Record<string, unknown>) };
  delete constraint[DRAFT_KEY];
  return constraint;
};
