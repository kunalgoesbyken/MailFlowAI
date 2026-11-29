import { CANVAS_COLOR } from '@/lib/theme-colors';

export const APP_NAME = 'MailFlowAI';
export const APP_SHORT_NAME = 'MailFlow';
export const APP_DESCRIPTION = 'Free open-source Gmail client with bulk unsubscribe, inbox rules in plain words and an AI email assistant.';
export const THEME_COLOR_LIGHT = CANVAS_COLOR.light;
export const THEME_COLOR_DARK = CANVAS_COLOR.dark;

export const APP_ICONS = {
  small: '/icons/icon-192.png',
  large: '/icons/icon-512.png',
  apple: '/icons/apple-touch-icon.png',
  favicon: '/icons/favicon-32.png',
} as const;

export const SERVICE_WORKER_URL = '/sw.js';
export const STATIC_ASSET_PREFIX = '/_next/static/';
export const WARM_CACHE_MESSAGE = 'warm-static-cache';
