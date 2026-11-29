import { z } from 'zod';
import { AI_CREDIT_HEADERS } from '@/lib/ai-credit-headers';
import { AI_ERROR } from '@/lib/ai-errors';
import { HttpError } from '@/lib/http-error';

const DEFAULT_DAILY_CREDITS = 5;
const MAX_DAILY_CREDITS = 10_000;
const MAX_CREDIT_KEYS = 10_000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const dailyCreditsSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.coerce.number().int().min(1).max(MAX_DAILY_CREDITS).default(DEFAULT_DAILY_CREDITS)
);

export type CreditStatus = { limit: number; remaining: number; resetAt: Date };

export type CreditReservation = { status: () => CreditStatus; refund: () => void };

type CreditEntry = { day: number; used: number };

type CreditLedgerOptions = { maxKeys?: number };

export const readDailyCredits = (value: string | undefined = process.env.AI_DAILY_CREDITS): number => {
  const parsed = dailyCreditsSchema.safeParse(value);
  if (!parsed.success) throw new HttpError(503, AI_ERROR.creditsMisconfigured);
  return parsed.data;
};

export const creditHeaders = ({ limit, remaining, resetAt }: CreditStatus): Record<string, string> => ({
  [AI_CREDIT_HEADERS.remaining]: String(remaining),
  [AI_CREDIT_HEADERS.limit]: String(limit),
  [AI_CREDIT_HEADERS.reset]: resetAt.toISOString(),
});

const dayOf = (now: number): number => Math.floor(now / MS_PER_DAY);

const resetOf = (day: number): Date => new Date((day + 1) * MS_PER_DAY);

const statusOf = (entry: CreditEntry, limit: number): CreditStatus => ({
  limit,
  remaining: Math.max(0, limit - entry.used),
  resetAt: resetOf(entry.day),
});

export const createCreditLedger = ({ maxKeys = MAX_CREDIT_KEYS }: CreditLedgerOptions = {}) => {
  const entries = new Map<string, CreditEntry>();
  let sweptDay = -1;

  const sweepExpired = (day: number): void => {
    if (sweptDay === day) return;
    sweptDay = day;
    for (const [key, entry] of entries) {
      if (entry.day !== day) entries.delete(key);
    }
  };

  const entryFor = (key: string, now: number): CreditEntry => {
    const day = dayOf(now);
    sweepExpired(day);
    return entries.get(key) ?? { day, used: 0 };
  };

  const remember = (key: string, entry: CreditEntry): void => {
    entries.delete(key);
    entries.set(key, entry);
    for (const oldest of entries.keys()) {
      if (entries.size <= maxKeys) break;
      entries.delete(oldest);
    }
  };

  const peek = (key: string, limit: number, now: number = Date.now()): CreditStatus =>
    statusOf(entryFor(key, now), limit);

  const reserve = (key: string, limit: number, now: number = Date.now()): CreditReservation => {
    const entry = entryFor(key, now);
    if (entry.used >= limit) {
      const status = statusOf(entry, limit);
      throw new HttpError(429, AI_ERROR.creditsExhausted, creditHeaders(status), { resetAt: status.resetAt.toISOString() });
    }
    entry.used += 1;
    remember(key, entry);

    let refunded = false;
    return {
      status: () => statusOf(entry, limit),
      refund: () => {
        if (refunded) return;
        refunded = true;
        entry.used -= 1;
      },
    };
  };

  return { peek, reserve };
};
