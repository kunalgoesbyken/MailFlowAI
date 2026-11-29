import { DAY_MS } from '@/lib/time';

export const CORRESPONDENT_LIMITS = {
  lookupsPerRun: 25,
  lookupConcurrency: 4,
  unwrittenTtlMs: DAY_MS,
} as const;
