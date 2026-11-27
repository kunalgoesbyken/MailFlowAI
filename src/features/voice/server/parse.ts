import type { z } from 'zod';
import { HttpError } from '@/lib/chat-guard';

export const parseBody = <Schema extends z.ZodTypeAny>(schema: Schema, body: unknown): z.output<Schema> => {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  if (result.error.issues.some((issue) => issue.code === 'too_big')) {
    throw new HttpError(413, 'Text is too long');
  }
  throw new HttpError(400, 'Invalid request');
};
