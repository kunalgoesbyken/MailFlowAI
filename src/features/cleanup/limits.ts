export const COLD_AI_LIMITS = {
  maxPerCheck: 60,
  batchSize: 20,
  idChars: 64,
  fromChars: 100,
  subjectChars: 120,
  snippetChars: 150,
  reasonChars: 100,
} as const;

export const COLD_RUN_BATCHES = Math.ceil(COLD_AI_LIMITS.maxPerCheck / COLD_AI_LIMITS.batchSize);
