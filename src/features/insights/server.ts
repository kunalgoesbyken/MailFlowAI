import { z } from 'zod';
import { HttpError } from '@/lib/http-error';
import { clean } from '@/lib/prompt';
import { HOURS_PER_DAY } from './format';
import { DIGEST_DAYS, DIGEST_LIMITS, SUGGESTION_KINDS } from './limits';
import type { DigestRequest, DigestResponse } from './types';

const MAX_PERCENT = 100;
const NAME_UNITS_PER_CHAR = 2;

const count = z.number().int().min(0).max(DIGEST_LIMITS.maxCount);
const share = z.number().int().min(0).max(MAX_PERCENT);

const canonicalLocale = (value: string): string | null => {
  try {
    return Intl.getCanonicalLocales(value)[0] ?? null;
  } catch {
    return null;
  }
};

const locale = z
  .string()
  .max(DIGEST_LIMITS.maxLocaleChars)
  .transform((value, context) => {
    const canonical = canonicalLocale(value);
    if (canonical) return canonical;
    context.addIssue({ code: 'custom', message: 'Invalid locale' });
    return z.NEVER;
  });

const requestSchema = z.object({
  locale,
  days: z.number().int().min(0).max(DIGEST_DAYS),
  received: count,
  sent: count,
  previousReceived: count.nullable(),
  previousSent: count.nullable(),
  inboxUnread: count,
  unreadOlderThanMonth: count,
  medianReplyMinutes: z.number().int().min(0).max(DIGEST_LIMITS.maxMinutes).nullable(),
  replies: count,
  busiestHour: z.number().int().min(0).max(HOURS_PER_DAY - 1).nullable(),
  newsletterReadPercent: share.nullable(),
  senders: z
    .array(
      z.object({
        id: z.string().min(1).max(DIGEST_LIMITS.maxSenderIdChars),
        name: z.string().max(DIGEST_LIMITS.maxSenderNameChars * NAME_UNITS_PER_CHAR),
        count,
        readPercent: share,
        newsletter: z.boolean(),
      })
    )
    .max(DIGEST_LIMITS.maxSenders),
});

export const digestOutputSchema = z.object({
  summary: z.string(),
  suggestions: z.array(
    z.object({
      kind: z.enum(SUGGESTION_KINDS),
      senderId: z.string().nullable(),
      reason: z.string(),
    })
  ),
});

export const parseDigestRequest = (body: unknown): DigestRequest => {
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, 'Invalid insights request');

  const seen = new Set<string>();
  const senders = parsed.data.senders.flatMap((sender) => {
    if (seen.has(sender.id)) return [];
    seen.add(sender.id);
    return [{ ...sender, name: clean(sender.name, DIGEST_LIMITS.maxSenderNameChars) }];
  });
  return { ...parsed.data, senders };
};

export const sanitizeDigest = (output: z.infer<typeof digestOutputSchema>, request: DigestRequest): DigestResponse => {
  const known = new Set(request.senders.map((sender) => sender.id));
  return {
    summary: clean(output.summary, DIGEST_LIMITS.maxSummaryChars),
    suggestions: output.suggestions
      .map((suggestion) => ({
        kind: suggestion.kind,
        senderId: suggestion.senderId && known.has(suggestion.senderId) ? suggestion.senderId : null,
        reason: clean(suggestion.reason, DIGEST_LIMITS.maxReasonChars),
      }))
      .filter((suggestion) => suggestion.reason)
      .slice(0, DIGEST_LIMITS.suggestions),
  };
};
