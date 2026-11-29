import { useSyncExternalStore } from 'react';

const TABLET_MEDIA_QUERY = '(min-width: 768px)';
const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

export type ViewportTier = 'mobile' | 'tablet' | 'desktop';

export const isDesktopViewport = (): boolean => window.matchMedia(DESKTOP_MEDIA_QUERY).matches;

const currentTier = (): ViewportTier => {
  if (isDesktopViewport()) return 'desktop';
  return window.matchMedia(TABLET_MEDIA_QUERY).matches ? 'tablet' : 'mobile';
};

const subscribe = (onChange: () => void): (() => void) => {
  const queries = [TABLET_MEDIA_QUERY, DESKTOP_MEDIA_QUERY].map((query) => window.matchMedia(query));
  for (const query of queries) query.addEventListener('change', onChange);
  return () => {
    for (const query of queries) query.removeEventListener('change', onChange);
  };
};

const serverTier = (): ViewportTier => 'desktop';

export const useViewportTier = (): ViewportTier => useSyncExternalStore(subscribe, currentTier, serverTier);
