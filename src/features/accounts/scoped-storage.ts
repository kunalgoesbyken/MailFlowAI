import { createJSONStorage, type StateStorage } from 'zustand/middleware';
import { useAppStore } from '@/store';
import { accountOfUser, getAccount } from '@/features/flow/account';
import { registerAccountCleanup } from '@/lib/account-data';
import { removeLocalStorageKeys } from '@/lib/local-storage';

type OwnerOf = (legacyValue: string) => string | null;

const KEY_SEPARATOR = ':';

const scopedKey = (name: string, account: string): string => `${name}${KEY_SEPARATOR}${account}`;

const belongsToAccount = (key: string, account: string): boolean => {
  const separatorAt = key.indexOf(KEY_SEPARATOR);
  return separatorAt > 0 && key.slice(separatorAt + 1) === account;
};

const claimLegacy = (name: string, account: string, ownerOf?: OwnerOf): string | null => {
  const legacy = localStorage.getItem(name);
  if (legacy === null) return null;

  const owner = ownerOf ? ownerOf(legacy) : account;
  localStorage.removeItem(name);
  if (!owner) return null;

  const ownerKey = scopedKey(name, owner);
  if (localStorage.getItem(ownerKey) === null) localStorage.setItem(ownerKey, legacy);
  return owner === account ? legacy : null;
};

const accountStorage = (ownerOf?: OwnerOf): StateStorage => ({
  getItem: (name) => {
    const account = getAccount();
    if (!account) return null;
    return localStorage.getItem(scopedKey(name, account)) ?? claimLegacy(name, account, ownerOf);
  },
  setItem: (name, value) => {
    const account = getAccount();
    if (account) localStorage.setItem(scopedKey(name, account), value);
  },
  removeItem: (name) => {
    const account = getAccount();
    if (account) localStorage.removeItem(scopedKey(name, account));
  },
});

export const accountScopedStorage = <S>(ownerOf?: OwnerOf) => createJSONStorage<S>(() => accountStorage(ownerOf));

registerAccountCleanup((account) => {
  removeLocalStorageKeys((key) => belongsToAccount(key, account));
});

export const rehydrateOnAccountChange = (rehydrate: () => unknown): void => {
  useAppStore.subscribe((state, previous) => {
    if (accountOfUser(state.user) !== accountOfUser(previous.user)) void rehydrate();
  });
};

export const rehydrateOnStorageChange = (name: string, rehydrate: () => unknown): void => {
  if (typeof window === 'undefined') return;
  window.addEventListener('storage', (event) => {
    const account = getAccount();
    if (account && event.key === scopedKey(name, account)) void rehydrate();
  });
};
