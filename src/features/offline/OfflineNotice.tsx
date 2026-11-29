import { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';
import { Notice } from '@/components/ui/notice';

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
    <Notice className="gap-2">
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden />
      You are offline. Mail saved on this device is still readable; sending and refreshing need a connection.
    </Notice>
  );
}
