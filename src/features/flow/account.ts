import { useAppStore } from '@/store';
import { normalizeAccount } from '@/lib/account-data';
import { DEFAULT_PROVIDER_ID, type ProviderId } from '@/services/mail/provider-id';

export const getAccount = (): string | null => {
  const email = useAppStore.getState().user?.emailAddress;
  return email ? normalizeAccount(email) : null;
};

export const requireAccount = (): string => {
  const account = getAccount();
  if (!account) throw new Error('Sign in to use this feature');
  return account;
};

export const getProviderId = (): ProviderId => useAppStore.getState().user?.provider ?? DEFAULT_PROVIDER_ID;
