import { z } from 'zod';
import { AI_CREDIT_HEADERS } from '@/lib/ai-credit-headers';
import { AI_ERROR } from '@/lib/ai-errors';
import { HttpError } from '@/lib/errors';
import { DAY_MS, MINUTE_MS } from '@/lib/time';

const DEFAULT_DAILY_CREDITS = 5;
const MAX_DAILY_CREDITS = 10_000;
const MAX_CREDIT_KEYS = 10_000;
const RUN_TTL_MS = 10 * MINUTE_MS;

const dailyCreditsSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.coerce.number().int().min(1).max(MAX_DAILY_CREDITS).default(DEFAULT_DAILY_CREDITS)
);

export type CreditStatus = { limit: number; remaining: number; resetAt: Date };

export type CreditReservation = {
  status: () => CreditStatus;
  refund: () => void;
  confirm: () => void;
  runId: () => string | null;
};

type CreditEntry = { day: number; used: number };

type RunEntry = { id: string; entry: CreditEntry; calls: number; expiresAt: number };

type CreditLedgerOptions = { maxKeys?: number; runTtlMs?: number; newRunId?: () => string };

type ReserveOptions = { runId?: string | null; maxRunCalls?: number; now?: number };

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
  runTtlMs = RUN_TTL_MS,
  newRunId = () => crypto.randomUUID(),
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

  const runKeyOf = (key: string, runId: string): string => `${key}|${runId}`;

  const joinRun = (key: string, runId: string, maxRunCalls: number, now: number): RunEntry | null => {
    const runKey = runKeyOf(key, runId);
    const run = runs.get(runKey);
    if (!run) return null;
    if (run.expiresAt > now && run.calls < maxRunCalls && run.entry.day === dayOf(now)) return run;
    runs.delete(runKey);
    return null;
  };

  const joinedReservation = (run: RunEntry, limit: number): CreditReservation => {
    run.calls += 1;
    return { status: () => statusOf(run.entry, limit), confirm: () => undefined, refund: () => undefined, runId: () => run.id };
  };

  const openingReservation = (
    key: string,
    entry: CreditEntry,
    limit: number,
    opensRun: boolean,
    now: number
  ): CreditReservation => {
    let refunded = false;
    let confirmed = false;
    let run: RunEntry | null = null;

    return {
      status: () => statusOf(entry, limit),
      confirm: () => {
        confirmed = true;
        if (!opensRun || refunded) return;
        run = { id: newRunId(), entry, calls: 1, expiresAt: now + runTtlMs };
        remember(runs, runKeyOf(key, run.id), run);
      },
      refund: () => {
        if (refunded || confirmed) return;
        refunded = true;
        entry.used -= 1;
      },
      runId: () => run?.id ?? null,
    };
  };

  const reserve = (
    key: string,
    limit: number,
    { runId = null, maxRunCalls, now = Date.now() }: ReserveOptions = {}
  ): CreditReservation => {
    const joined = runId && maxRunCalls !== undefined ? joinRun(key, runId, maxRunCalls, now) : null;
    if (joined) return joinedReservation(joined, limit);

    const entry = entryFor(key, now);
    if (entry.used >= limit) {
      const status = statusOf(entry, limit);
      throw new HttpError(429, AI_ERROR.creditsExhausted, creditHeaders(status), { resetAt: status.resetAt.toISOString() });
    }
    entry.used += 1;
    remember(entries, key, entry);
    return openingReservation(key, entry, limit, maxRunCalls !== undefined, now);
  };

  return { peek, reserve };
};
