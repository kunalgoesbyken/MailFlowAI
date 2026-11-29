import { useSyncExternalStore } from 'react';

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const subscribe = (onChange: () => void): (() => void) => {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

const snapshot = (): boolean => window.matchMedia(REDUCED_MOTION_QUERY).matches;
const serverSnapshot = (): boolean => true;

export const usePrefersReducedMotion = (): boolean => useSyncExternalStore(subscribe, snapshot, serverSnapshot);
