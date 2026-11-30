export const CHAT_LIMITS = {
  maxMessages: 40,
  maxPartsPerMessage: 48,
  maxTextChars: 4000,
  maxContextBytes: 16 * 1024,
  maxRecentEmails: 6,
  idChars: 128,
  lineChars: 120,
  addressChars: 200,
  nameChars: 100,
  dateChars: 40,
  maxCount: 1_000_000,
  maxOutputTokens: 1024,
} as const;

export const DEMO_CHAT_BUDGET = { messages: 16, steps: 4 } as const;
