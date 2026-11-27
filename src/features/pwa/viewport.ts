const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

export const isDesktopViewport = (): boolean => window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
