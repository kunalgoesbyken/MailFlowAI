import { useEffect, useRef } from 'react';

const isVisible = (): boolean => document.visibilityState === 'visible';

export function useIntervalWhenVisible(callback: () => void, intervalMs: number, enabled = true): void {
  const latest = useRef(callback);

  useEffect(() => {
    latest.current = callback;
  });

  useEffect(() => {
    if (!enabled) return;
    const runIfVisible = (): void => {
      if (isVisible()) latest.current();
    };
    const interval = setInterval(runIfVisible, intervalMs);
    document.addEventListener('visibilitychange', runIfVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', runIfVisible);
    };
  }, [intervalMs, enabled]);
}
