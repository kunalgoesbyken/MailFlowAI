import { useEffect } from 'react';
import { useAppStore } from '@/store';
import { readCachedInbox, writeCachedInbox } from './inbox-cache';

const WRITE_DEBOUNCE_MS = 1500;

const currentAccount = (): string | null => useAppStore.getState().user?.emailAddress.toLowerCase() ?? null;

export function useInboxCache(): void {
  const account = useAppStore((state) => state.user?.emailAddress.toLowerCase() ?? null);

  useEffect(() => {
    if (!account) return;
    let cancelled = false;

    readCachedInbox(account)
      .then((emails) => {
        const state = useAppStore.getState();
        const untouched = state.emails.inbox.length === 0 && state.pagination.inbox.lastLoadedAt === null;
        if (!cancelled && emails.length && untouched && currentAccount() === account) state.setEmails('inbox', emails);
      })
      .catch((error) => console.warn('Could not read the saved inbox', error));

    return () => {
      cancelled = true;
    };
  }, [account]);

  useEffect(() => {
    if (!account) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const unsubscribe = useAppStore.subscribe((state, previous) => {
      const changed =
        state.emails.inbox !== previous.emails.inbox ||
        state.pagination.inbox.lastLoadedAt !== previous.pagination.inbox.lastLoadedAt;
      if (!changed || state.pagination.inbox.lastLoadedAt === null) return;

      clearTimeout(timer);
      timer = setTimeout(() => {
        if (currentAccount() !== account) return;
        writeCachedInbox(account, useAppStore.getState().emails.inbox).catch((error) =>
          console.warn('Could not save the inbox for offline reading', error)
        );
      }, WRITE_DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [account]);
}
