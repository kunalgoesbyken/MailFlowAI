import { DAY_MS, MINUTE_MS } from '@/lib/time';

export const SAMPLE_SIZES = [500, 1000, 2500, 5000] as const;
export const DEFAULT_SAMPLE_SIZE = 1000;
export const LIST_PAGE_SIZE = 500;
export const FETCH_CONCURRENCY = 8;

export const VOLUME_DAYS = 30;
export const DIGEST_DAYS = 7;
export const TOP_SENDERS = 10;

export const DIGEST_LIMITS = {
  maxSenders: 12,
  maxSenderNameChars: 40,
  maxSenderIdChars: 8,
  maxLocaleChars: 35,
  maxCount: 1_000_000,
  maxMinutes: (10 * 365 * DAY_MS) / MINUTE_MS,
  maxSummaryChars: 900,
  maxReasonChars: 240,
  suggestions: 3,
} as const;

export const SENDER_ID_PREFIX = 's';
export const UNKNOWN_SENDER = 'unknown sender';

export const SUGGESTION_KINDS = ['unsubscribe', 'rule', 'snooze'] as const;
