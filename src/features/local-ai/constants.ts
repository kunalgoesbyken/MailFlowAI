import { repoFile } from '@/lib/links';

export const MODEL_LANGUAGES = ['en', 'es', 'ja', 'de', 'fr'] as const;

export const DEFAULT_OUTPUT_LANGUAGE = 'en';

export const OUTPUT_RESERVE_TOKENS = 1024;

export const DOWNLOAD_POLL_MS = 5000;

export const LOCAL_AI_DOCS_URL = repoFile('docs/privacy.md#on-device-ai');
