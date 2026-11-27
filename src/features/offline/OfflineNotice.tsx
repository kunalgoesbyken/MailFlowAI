import { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
};

const isOffline = (): boolean => !navigator.onLine;
const serverSnapshot = (): boolean => false;

export function OfflineNotice() {
  const offline = useSyncExternalStore(subscribe, isOffline, serverSnapshot);
  if (!offline) return null;

  return (
    <p role="status" className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden />
      You are offline. Mail saved on this device is still readable; sending and refreshing need a connection.
    </p>
  );
}
