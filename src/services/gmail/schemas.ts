import { z } from 'zod';
import type { GmailMessage } from '@/types/email';

const messageEnvelopeSchema = z.object({ id: z.string(), threadId: z.string() });

export const gmailMessageSchema = z.custom<GmailMessage>((value) => messageEnvelopeSchema.safeParse(value).success);

export const gmailThreadSchema = z.object({ messages: z.array(gmailMessageSchema).default([]) });
