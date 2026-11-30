import { CANVAS_COLOR } from '@/lib/theme-colors';
import { APP_PATH } from '@/lib/routes';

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
export const UPDATE_READY_MESSAGE = 'A new version of MailFlowAI is ready';
export const UPDATE_READY_ACTION = 'Reload';
export const UPDATE_READY_TOAST_MS = 30_000;

export const LAUNCH_ACTION_PARAM = 'action';
export const LAUNCH_ACTION = { compose: 'compose', search: 'search' } as const;
export type LaunchAction = (typeof LAUNCH_ACTION)[keyof typeof LAUNCH_ACTION];

const launchUrl = (action: LaunchAction): string => `${APP_PATH}?${LAUNCH_ACTION_PARAM}=${action}`;

export const APP_SHORTCUTS = [
  { name: 'Compose', short_name: 'Compose', description: 'Write a new message', url: launchUrl(LAUNCH_ACTION.compose) },
  { name: 'Search mail', short_name: 'Search', description: 'Search your mail', url: launchUrl(LAUNCH_ACTION.search) },
];
