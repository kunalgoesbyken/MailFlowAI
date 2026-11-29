import { useEffect } from 'react';
import { useAppStore } from '@/store';
import { isFolder } from '@/types/email';
import { refreshFolder } from './useEmails';

const POLL_INTERVAL_MS = 30_000;

export function useViewSync(): void {
  const currentView = useAppStore((state) => state.currentView);
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!isFolder(currentView)) {
      void refreshFolder('inbox');
      return;
    }

    void refreshFolder(currentView);
    const interval = setInterval(() => void refreshFolder(currentView), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [currentView, isAuthenticated]);
}
