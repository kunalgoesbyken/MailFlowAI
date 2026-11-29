import type { Email, FolderPage } from '@/types/email';

const timeOf = (email: Email): number => new Date(email.date).getTime();

export const withoutEmail = (emails: Email[], emailId: string): Email[] => emails.filter((email) => email.id !== emailId);

export const withEmailFirst = (emails: Email[], email: Email): Email[] => [email, ...withoutEmail(emails, email.id)];

export const withEmailsNewestFirst = (emails: Email[], added: Email[]): Email[] =>
  [...emails, ...added].sort((a, b) => timeOf(b) - timeOf(a));

export const mergeFirstPage = (loaded: FolderPage, first: FolderPage): FolderPage => {
  if (first.nextPageToken === null || first.emails.length === 0) return first;

  const freshIds = new Set(first.emails.map((email) => email.id));
  const oldestFresh = Math.min(...first.emails.map(timeOf));
  const olderPages = loaded.emails.filter((email) => !freshIds.has(email.id) && timeOf(email) <= oldestFresh);

  return olderPages.length === 0
    ? first
    : { emails: [...first.emails, ...olderPages], nextPageToken: loaded.nextPageToken };
};

export const appendPage = (loaded: FolderPage, next: FolderPage): FolderPage => {
  const loadedIds = new Set(loaded.emails.map((email) => email.id));
  return {
    emails: [...loaded.emails, ...next.emails.filter((email) => !loadedIds.has(email.id))],
    nextPageToken: next.nextPageToken,
  };
};
