import type { Email } from '@/types/email';

export type ThreadStatus = 'waiting' | 'replied' | 'unknown';

const latestTime = (emails: Email[]): number | null => {
  const times = emails.map((email) => email.date.getTime()).filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
};

export const getThreadStatus = (thread: Email[], account: string): ThreadStatus => {
  const isMine = (email: Email) => email.from.email.toLowerCase() === account;
  const lastMine = latestTime(thread.filter(isMine));
  if (lastMine === null) return 'unknown';

  const lastOther = latestTime(thread.filter((email) => !isMine(email)));
  return lastOther !== null && lastOther > lastMine ? 'replied' : 'waiting';
};
