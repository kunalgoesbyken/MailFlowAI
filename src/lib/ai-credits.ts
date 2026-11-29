import { z } from 'zod';
import { AI_CREDIT_HEADERS } from '@/lib/ai-credit-headers';
import { AI_ERROR } from '@/lib/ai-errors';
import { HttpError } from '@/lib/errors';
import { DAY_MS, MINUTE_MS } from '@/lib/time';

const DEFAULT_DAILY_CREDITS = 5;
const MAX_DAILY_CREDITS = 10_000;
const MAX_CREDIT_KEYS = 10_000;
const RUN_MAX_CALLS = 40;
const RUN_TTL_MS = 15 * MINUTE_MS;

const dailyCreditsSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.coerce.number().int().min(1).max(MAX_DAILY_CREDITS).default(DEFAULT_DAILY_CREDITS)
);

export type CreditStatus = { limit: number; remaining: number; resetAt: Date };

export type CreditReservation = { status: () => CreditStatus; refund: () => void; confirm: () => void };

type CreditEntry = { day: number; used: number };

type RunEntry = { entry: CreditEntry; calls: number; delivered: boolean; refunded: boolean; expiresAt: number };

type CreditLedgerOptions = { maxKeys?: number; runMaxCalls?: number; runTtlMs?: number };

type ReserveOptions = { runId?: string | null; now?: number };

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

const dayOf = (now: number): number => Math.floor(now / DAY_MS);

const resetOf = (day: number): Date => new Date((day + 1) * DAY_MS);

const statusOf = (entry: CreditEntry, limit: number): CreditStatus => ({
  limit,
  remaining: Math.max(0, limit - entry.used),
  resetAt: resetOf(entry.day),
});

export const createCreditLedger = ({
  maxKeys = MAX_CREDIT_KEYS,
  runMaxCalls = RUN_MAX_CALLS,
  runTtlMs = RUN_TTL_MS,
}: CreditLedgerOptions = {}) => {
  const entries = new Map<string, CreditEntry>();
  const runs = new Map<string, RunEntry>();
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

  const remember = <Value>(store: Map<string, Value>, key: string, value: Value): void => {
    store.delete(key);
    store.set(key, value);
    for (const oldest of store.keys()) {
      if (store.size <= maxKeys) break;
      store.delete(oldest);
    }
  };

  const peek = (key: string, limit: number, now: number = Date.now()): CreditStatus =>
    statusOf(entryFor(key, now), limit);

  const openRun = (runKey: string, now: number): RunEntry | null => {
    const run = runs.get(runKey);
    if (!run) return null;
    if (run.expiresAt > now && run.calls < runMaxCalls && run.entry.day === dayOf(now)) return run;
    runs.delete(runKey);
    return null;
  };

  const reservationFor = (entry: CreditEntry, limit: number, runKey: string | null, run: RunEntry | null): CreditReservation => {
    let refunded = false;
    return {
      status: () => statusOf(entry, limit),
      confirm: () => {
        if (run) run.delivered = true;
      },
      refund: () => {
        if (refunded) return;
        refunded = true;
        if (run) {
          if (run.delivered || run.refunded) return;
          run.refunded = true;
          if (runKey) runs.delete(runKey);
        }
        entry.used -= 1;
      },
    };
  };

  const reserve = (key: string, limit: number, { runId = null, now = Date.now() }: ReserveOptions = {}): CreditReservation => {
    const runKey = runId ? `${key}|${runId}` : null;
    const joined = runKey ? openRun(runKey, now) : null;
    if (joined) {
      joined.calls += 1;
      return reservationFor(joined.entry, limit, runKey, joined);
    }

    const entry = entryFor(key, now);
    if (entry.used >= limit) {
      const status = statusOf(entry, limit);
      throw new HttpError(429, AI_ERROR.creditsExhausted, creditHeaders(status), { resetAt: status.resetAt.toISOString() });
    }
    entry.used += 1;
    remember(entries, key, entry);

    if (!runKey) return reservationFor(entry, limit, null, null);
    const run: RunEntry = { entry, calls: 1, delivered: false, refunded: false, expiresAt: now + runTtlMs };
    remember(runs, runKey, run);
    return reservationFor(entry, limit, runKey, run);
  };

  return { peek, reserve };
};
