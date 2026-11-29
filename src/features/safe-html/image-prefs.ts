import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { registerAccountCleanup } from '@/lib/account-data';

const STORAGE_KEY = 'mailflow-remote-images';
const MAX_SENDERS = 2000;

type ImagePrefsState = {
  allowed: string[];
  allow: (account: string, sender: string) => void;
  revoke: (account: string, sender: string) => void;
};

const keyOf = (account: string, sender: string): string => JSON.stringify([account.toLowerCase(), sender.toLowerCase()]);

export const useImagePrefs = create<ImagePrefsState>()(
  persist(
    (set) => ({
      allowed: [],
      allow: (account, sender) =>
        set((state) => {
          const key = keyOf(account, sender);
          return { allowed: [...state.allowed.filter((entry) => entry !== key), key].slice(-MAX_SENDERS) };
        }),
      revoke: (account, sender) =>
        set((state) => ({ allowed: state.allowed.filter((entry) => entry !== keyOf(account, sender)) })),
    }),
    { name: STORAGE_KEY, partialize: (state) => ({ allowed: state.allowed }) }
  )
);

registerAccountCleanup((account) => {
  const prefix = `[${JSON.stringify(account.toLowerCase())},`;
  useImagePrefs.setState((state) => ({ allowed: state.allowed.filter((entry) => !entry.startsWith(prefix)) }));
});

export const useSenderImagesAllowed = (account: string | null, sender: string): boolean =>
  useImagePrefs((state) => account !== null && state.allowed.includes(keyOf(account, sender)));
