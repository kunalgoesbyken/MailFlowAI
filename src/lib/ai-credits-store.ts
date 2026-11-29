import { create } from 'zustand';
import { z } from 'zod';
import { AI_CREDIT_HEADERS } from '@/lib/ai-credit-headers';

type CreditsState = { limit: number | null; remaining: number | null; resetAt: Date | null };

const countSchema = z
  .string()
  .refine((value) => String(Number(value)) === value)
  .transform(Number)
  .pipe(z.number().int().min(0));
const instantSchema = z.string().datetime();

const EMPTY: CreditsState = { limit: null, remaining: null, resetAt: null };

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

export const useAiCredits = create<CreditsState>()(() => EMPTY);

let resetTimer: ReturnType<typeof setTimeout> | undefined;

const readCount = (headers: Headers, name: string): number | null => {
  const parsed = countSchema.safeParse(headers.get(name));
  return parsed.success ? parsed.data : null;
};

const readInstant = (headers: Headers, name: string): Date | null => {
  const parsed = instantSchema.safeParse(headers.get(name));
  return parsed.success ? new Date(parsed.data) : null;
};

const scheduleReset = ({ remaining, resetAt }: CreditsState): void => {
  clearTimeout(resetTimer);
  if (remaining !== 0 || !resetAt) return;
  resetTimer = setTimeout(
    () => useAiCredits.setState((state) => ({ remaining: state.limit, resetAt: null })),
    Math.max(0, resetAt.getTime() - Date.now())
  );
};

export const recordAiCredits = (headers: Headers): void => {
  const remaining = readCount(headers, AI_CREDIT_HEADERS.remaining);
  const limit = readCount(headers, AI_CREDIT_HEADERS.limit);
  const resetAt = readInstant(headers, AI_CREDIT_HEADERS.reset);
  if (remaining === null && limit === null && resetAt === null) return;
  useAiCredits.setState((state) => ({
    remaining: remaining ?? state.remaining,
    limit: limit ?? state.limit,
    resetAt: resetAt ?? state.resetAt,
  }));
  scheduleReset(useAiCredits.getState());
};

export const isAiExhausted = ({ remaining, resetAt }: CreditsState): boolean => remaining === 0 && resetAt !== null;

export const creditsUsedMessage = (resetAt: Date | null): string =>
  resetAt ? `Daily AI credits used. Resets at ${timeFormat.format(resetAt)}` : 'Daily AI credits used.';

export const remainingAiCredits = (): number | null => useAiCredits.getState().remaining;

type AiGate = { disabled: boolean; title: string | undefined };

export const useAiGate = (): AiGate => {
  const state = useAiCredits();
  return isAiExhausted(state) ? { disabled: true, title: creditsUsedMessage(state.resetAt) } : { disabled: false, title: undefined };
};
