import type { AiCaller } from '@/lib/ai-route';

export const CHAT_LIMITS = {
  maxMessages: 40,
  maxPartsPerMessage: 48,
  maxTextChars: 4000,
  maxContextBytes: 16 * 1024,
  maxRecentEmails: 10,
  idChars: 128,
  lineChars: 200,
  addressChars: 200,
  nameChars: 100,
  dateChars: 40,
  maxCount: 1_000_000,
  maxOutputTokens: 1024,
} as const;

type ChatBudget = { messages: number; steps: number };

export const CHAT_BUDGETS: Record<AiCaller['kind'], ChatBudget> = {
  user: { messages: CHAT_LIMITS.maxMessages, steps: 5 },
  demo: { messages: 16, steps: 3 },
};
