import { z } from 'zod';

export type AccountCleanup = (account: string) => Promise<void> | void;

const PENDING_KEY = 'mailflow-accounts-pending-clear';
const pendingSchema = z.array(z.string());
const cleanups = new Set<AccountCleanup>();

export const normalizeAccount = (account: string): string => account.trim().toLowerCase();

export const registerAccountCleanup = (cleanup: AccountCleanup): void => {
  cleanups.add(cleanup);
};

const readPending = (): string[] => {
  try {
    const parsed = pendingSchema.safeParse(JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]'));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
};

const writePending = (accounts: string[]): void => {
  try {
    if (accounts.length) localStorage.setItem(PENDING_KEY, JSON.stringify(accounts));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    return;
  }
};

const setPending = (account: string, pending: boolean): void => {
  const others = readPending().filter((entry) => entry !== account);
  writePending(pending ? [...others, account] : others);
};

export const clearAccountData = async (account: string): Promise<void> => {
  const id = normalizeAccount(account);
  setPending(id, true);
  const results = await Promise.allSettled([...cleanups].map(async (cleanup) => cleanup(id)));
  const failures = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected');
  for (const failure of failures) console.warn(`Could not remove saved data of ${id}`, failure.reason);
  if (failures.length === 0) setPending(id, false);
};

export const sweepAccountData = async (signedIn: readonly string[]): Promise<void> => {
  const keep = new Set(signedIn.map(normalizeAccount));
  for (const account of readPending()) {
    if (keep.has(account)) setPending(account, false);
    else await clearAccountData(account);
  }
};
