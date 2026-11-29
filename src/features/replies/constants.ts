import { LABEL_PREFIX, labelNameFor } from '@/features/triage/categories';
import { DAY_MS, MINUTE_MS } from '@/lib/time';

export const NEEDS_REPLY_LABEL = labelNameFor('needs-reply');
export const AWAITING_REPLY_LABEL = `${LABEL_PREFIX}Awaiting reply`;

export const AWAITING_AFTER_DAYS = 3;
export const AWAITING_AFTER_MS = AWAITING_AFTER_DAYS * DAY_MS;
export const LOOKBACK_MS = 14 * DAY_MS;
export const CLOCK_SKEW_MS = 15 * MINUTE_MS;

export const PASS_LIMITS = {
  refsPerQuery: 200,
  threadsPerQuery: 40,
  fetchConcurrency: 4,
  listRows: 30,
} as const;
