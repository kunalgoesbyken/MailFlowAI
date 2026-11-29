import { createJSONStorage, type StateStorage } from 'zustand/middleware';
import { useAppStore } from '@/store';
import { getAccount } from '@/features/flow/account';
import { registerAccountCleanup } from '@/lib/account-data';
import { removeLocalStorageKeys } from '@/lib/local-storage';

type OwnerOf = (legacyValue: string) => string | null;

const scopedKey = (name: string, account: string): string => `${name}:${account}`;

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
  const suffix = scopedKey('', account);
  removeLocalStorageKeys((key) => key.endsWith(suffix));
});

export const rehydrateOnAccountChange = (rehydrate: () => unknown): void => {
  useAppStore.subscribe((state, previous) => {
    if (state.user?.emailAddress !== previous.user?.emailAddress) void rehydrate();
  });
};

export const rehydrateOnStorageChange = (name: string, rehydrate: () => unknown): void => {
  if (typeof window === 'undefined') return;
  window.addEventListener('storage', (event) => {
    const account = getAccount();
    if (account && event.key === scopedKey(name, account)) void rehydrate();
  });
};
