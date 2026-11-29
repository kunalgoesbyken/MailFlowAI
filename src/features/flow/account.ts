import { useAppStore } from '@/store';
import { normalizeAccount } from '@/lib/account-data';

export const getAccount = (): string | null => {
  const email = useAppStore.getState().user?.emailAddress;
  return email ? normalizeAccount(email) : null;
};

export const requireAccount = (): string => {
  const account = getAccount();
  if (!account) throw new Error('Sign in to use this feature');
  return account;
};
