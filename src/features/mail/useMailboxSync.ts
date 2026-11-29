import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '@/store';
import { isFolder } from '@/types/email';
import { refreshFolder } from './mailbox';

const MAILBOX_POLL_INTERVAL_MS = 30_000;

export function useMailboxSync(): { isSyncing: boolean; sync: () => Promise<void> } {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const view = useAppStore((state) => state.currentView);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!isFolder(view)) {
      void refreshFolder('inbox');
      return;
    }
    void refreshFolder(view);
    const interval = setInterval(() => void refreshFolder(view), MAILBOX_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, view]);

  const sync = useCallback(async () => {
    if (!isFolder(view)) return;
    setIsSyncing(true);
    try {
      await refreshFolder(view);
    } finally {
      setIsSyncing(false);
    }
  }, [view]);

  return { isSyncing, sync };
}
