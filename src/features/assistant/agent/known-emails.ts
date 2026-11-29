import type { Email } from '@/types/email';

export type KnownEmails = {
  remember: (emails: Email[]) => void;
  get: (id: string) => Email | null;
  hasThread: (threadId: string) => boolean;
  resolve: (ids: string[]) => { emails: Email[]; unknown: string[] };
};

export const createKnownEmails = (seed: Email[] = []): KnownEmails => {
  const byId = new Map<string, Email>();
  const threads = new Set<string>();

  const remember = (emails: Email[]): void => {
    for (const email of emails) {
      byId.set(email.id, email);
      threads.add(email.threadId);
    }
  };

  remember(seed);

  return {
    remember,
    get: (id) => byId.get(id) ?? null,
    hasThread: (threadId) => threads.has(threadId),
    resolve: (ids) => {
      const unique = [...new Set(ids)];
      return {
        emails: unique.flatMap((id) => byId.get(id) ?? []),
        unknown: unique.filter((id) => !byId.has(id)),
      };
    },
  };
};
