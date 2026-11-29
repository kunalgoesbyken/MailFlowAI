import { useCallback, useState } from 'react';
import type { Folder } from '@/types/email';
import { refreshFolder } from './mailbox';

export function useFolderRefresh(folder: Folder | null): { isSyncing: boolean; refresh: () => Promise<void> } {
  const [isSyncing, setIsSyncing] = useState(false);

  const refresh = useCallback(async () => {
    if (!folder) return;
    setIsSyncing(true);
    try {
      await refreshFolder(folder);
    } finally {
      setIsSyncing(false);
    }
  }, [folder]);

  return { isSyncing, refresh };
}
