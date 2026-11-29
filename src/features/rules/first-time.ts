import type { Email } from '@/types/email';
import { findFirstTimeSenders } from '@/features/correspondents/lookup';
import { startsConversation } from './starts-conversation';

export const NO_FIRST_TIME_SENDERS: ReadonlySet<string> = new Set();

const timeOf = (email: Email): number => new Date(email.date).getTime() || 0;

export const loadFirstTimeSenders = async (emails: readonly Email[], account: string, now: number): Promise<ReadonlySet<string>> => {
  const senders = [...emails]
    .filter(startsConversation)
    .sort((a, b) => timeOf(b) - timeOf(a))
    .map((email) => email.from.email);
  return findFirstTimeSenders(account, senders, now);
};
