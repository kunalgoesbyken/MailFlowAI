import type { Email } from '@/types/email';

export type ThreadStatus = 'waiting' | 'replied' | 'unknown';

const latestTime = (emails: Email[]): number | null => {
  const times = emails.map((email) => email.date.getTime()).filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
};

export const getThreadStatus = (thread: Email[], account: string, watchedSince: number): Exclude<ThreadStatus, 'unknown'> => {
  const isMine = (email: Email) => email.from.email.toLowerCase() === account;
  const awaitingAfter = latestTime(thread.filter(isMine)) ?? watchedSince;
  const lastOther = latestTime(thread.filter((email) => !isMine(email)));
  return lastOther !== null && lastOther > awaitingAfter ? 'replied' : 'waiting';
};
