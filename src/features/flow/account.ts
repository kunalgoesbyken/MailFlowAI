import { useAppStore } from '@/store';
import type { UserProfile } from '@/types/email';
import { normalizeAccount } from '@/lib/account-data';
import { parseAccountKey, toAccountKey, type AccountKey } from '@/services/mail/account-key';
import { DEFAULT_PROVIDER_ID, type ProviderId } from '@/services/mail/provider-id';

export const storageAccount = (provider: ProviderId, address: string): string =>
  provider === DEFAULT_PROVIDER_ID ? normalizeAccount(address) : toAccountKey(provider, address);

export const storageAccountOfKey = (key: AccountKey): string => {
  const { provider, address } = parseAccountKey(key);
  return storageAccount(provider, address);
};

export const accountOfUser = (user: UserProfile | null): string | null =>
  user?.emailAddress ? storageAccount(user.provider ?? DEFAULT_PROVIDER_ID, user.emailAddress) : null;

export const getAccount = (): string | null => accountOfUser(useAppStore.getState().user);

export const requireAccount = (): string => {
  const account = getAccount();
  if (!account) throw new Error('Sign in to use this feature');
  return account;
};

export const getProviderId = (): ProviderId => useAppStore.getState().user?.provider ?? DEFAULT_PROVIDER_ID;
