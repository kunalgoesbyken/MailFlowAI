import type { Email } from '@/types/email';

const timeOf = (email: Email): number => new Date(email.date).getTime();

type RefreshResult = { emails: Email[]; keptOlder: boolean };

export const mergeRefresh = (existing: Email[], firstPage: Email[]): RefreshResult => {
  if (firstPage.length === 0) return { emails: [], keptOlder: false };
  const oldestFresh = Math.min(...firstPage.map(timeOf));
  const older = existing.filter((email) => timeOf(email) < oldestFresh);
  return { emails: [...firstPage, ...older], keptOlder: older.length > 0 };
};
