import { useEffect, useRef } from 'react';
import { useAppStore } from '@/store';
import { useIntervalWhenVisible } from '@/lib/use-interval-when-visible';
import { isFolder, type Folder } from '@/types/email';
import { refreshFolder } from './mailbox';
import { useFolderRefresh } from './useFolderRefresh';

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

  useEffect(() => {
    if (isAuthenticated) void refreshFolder(folder ?? 'inbox');
  }, [isAuthenticated, folder]);

  useIntervalWhenVisible(
    () => {
      if (folder) void refreshFolder(folder);
    },
    MAILBOX_POLL_INTERVAL_MS,
    isAuthenticated && folder !== null
  );

  useRefillWhenEmptied(folder);

  const { isSyncing, refresh } = useFolderRefresh(folder);

  return { isSyncing, sync: refresh };
}
