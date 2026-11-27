import type { MetadataRoute } from 'next';
import { APP_BACKGROUND_COLOR, APP_ICONS, APP_NAME, APP_SHORT_NAME } from '@/features/pwa/app-meta';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_SHORT_NAME,
    description: 'Free open-source Gmail client with an AI assistant.',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: APP_BACKGROUND_COLOR,
    theme_color: APP_BACKGROUND_COLOR,
    categories: ['productivity', 'utilities'],
    icons: [
      { src: APP_ICONS.small, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: APP_ICONS.large, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: APP_ICONS.large, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
