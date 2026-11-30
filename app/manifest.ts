import type { MetadataRoute } from 'next';
import { APP_PATH, HOME_PATH } from '@/lib/routes';
import { APP_DESCRIPTION, APP_ICONS, APP_NAME, APP_SHORTCUTS, APP_SHORT_NAME, THEME_COLOR_DARK } from '@/features/pwa/app-meta';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_SHORT_NAME,
    description: APP_DESCRIPTION,
    id: HOME_PATH,
    start_url: APP_PATH,
    scope: HOME_PATH,
    display: 'standalone',
    orientation: 'any',
    background_color: THEME_COLOR_DARK,
    theme_color: THEME_COLOR_DARK,
    categories: ['productivity', 'utilities'],
    icons: [
      { src: APP_ICONS.small, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: APP_ICONS.large, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: APP_ICONS.small, sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: APP_ICONS.large, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: APP_SHORTCUTS,
  };
}
