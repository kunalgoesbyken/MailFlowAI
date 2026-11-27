import { useAppStore } from '@/store';

export const getAccount = (): string | null => useAppStore.getState().user?.emailAddress.toLowerCase() ?? null;

export const requireAccount = (): string => {
  const account = getAccount();
  if (!account) throw new Error('Sign in to use this feature');
  return account;
};
