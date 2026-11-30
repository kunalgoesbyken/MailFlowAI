import { z } from 'zod';
import { SUGGESTION_KINDS } from './limits';
import type { InsightsSnapshot } from './types';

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

export const snapshotSchema: z.ZodType<InsightsSnapshot> = z.object({
  version: z.number(),
  account: z.string(),
  fetchedAt: z.number(),
  requested: z.number(),
  complete: z.boolean(),
  failed: z.number(),
  counts: z.object({ mailboxTotal: z.number(), inboxTotal: z.number(), inboxUnread: z.number() }),
  records: z.array(
    z.object({
      id: z.string(),
      threadId: z.string(),
      dateMs: z.number(),
      sent: z.boolean(),
      inInbox: z.boolean(),
      unread: z.boolean(),
      newsletter: z.boolean(),
      senderEmail: z.string(),
      senderName: z.string(),
    })
  ),
  digest: z
    .object({
      summary: z.string(),
      suggestions: z.array(
        z.object({
          kind: z.enum(SUGGESTION_KINDS),
          title: z.string(),
          reason: z.string(),
          senderEmail: z.string().nullable(),
          senderName: z.string().nullable(),
        })
      ),
      generatedAt: z.number(),
      basedOnFetchedAt: z.number(),
    })
    .nullable(),
});
