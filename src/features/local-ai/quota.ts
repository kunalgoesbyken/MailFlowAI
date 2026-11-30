import { OUTPUT_RESERVE_TOKENS } from './constants';
import type { LanguageModelSession } from './prompt-api';

type Constraint = { responseConstraint: object };

const windowOf = ({ contextWindow, inputQuota }: LanguageModelSession): number | null => contextWindow ?? inputQuota ?? null;

const usageOf = ({ contextUsage, inputUsage }: LanguageModelSession): number => contextUsage ?? inputUsage ?? 0;

const measure = (session: LanguageModelSession, input: string, options: Constraint): Promise<number> | null =>
  session.measureContextUsage?.(input, options) ?? session.measureInputUsage?.(input, options) ?? null;

export const fitsInContext = async (session: LanguageModelSession, input: string, options: Constraint): Promise<boolean> => {
  const limit = windowOf(session);
  const needed = measure(session, input, options);
  if (limit === null || needed === null) return true;
  return usageOf(session) + (await needed) + OUTPUT_RESERVE_TOKENS <= limit;
};
