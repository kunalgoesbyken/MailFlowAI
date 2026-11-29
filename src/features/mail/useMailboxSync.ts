import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppStore } from '@/store';
import { isFolder, type Folder } from '@/types/email';
import { refreshFolder } from './mailbox';

const MAILBOX_POLL_INTERVAL_MS = 30_000;

const useRefillWhenEmptied = (folder: Folder | null): void => {
  const remaining = useAppStore((state) => (folder ? state.emails[folder].length : 0));
  const hasOlder = useAppStore((state) => (folder ? state.pagination[folder].nextPageToken !== null : false));
  const previous = useRef(remaining);

  useEffect(() => {
    const emptied = previous.current > 0 && remaining === 0;
    previous.current = remaining;
    if (folder && emptied && hasOlder) void refreshFolder(folder);
  }, [folder, remaining, hasOlder]);
};

export function useMailboxSync(): { isSyncing: boolean; sync: () => Promise<void> } {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const view = useAppStore((state) => state.currentView);
  const folder = isFolder(view) ? view : null;
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!folder) {
      void refreshFolder('inbox');
      return;
    }
    void refreshFolder(folder);
    const interval = setInterval(() => void refreshFolder(folder), MAILBOX_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, folder]);

  useRefillWhenEmptied(folder);

  const sync = useCallback(async () => {
    if (!folder) return;
    setIsSyncing(true);
    try {
      await refreshFolder(folder);
    } finally {
      setIsSyncing(false);
    }
  }, [folder]);

  return { isSyncing, sync };
}
