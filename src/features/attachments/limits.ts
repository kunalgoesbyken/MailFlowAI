const MB = 1_000_000;

export const MAX_DOWNLOAD_BYTES = 35 * MB;
export const MAX_PREVIEW_BYTES = 15 * MB;
export const OBJECT_URL_REVOKE_DELAY_MS = 30_000;

export const PREVIEWABLE_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/bmp',
]);

export const PDF_TYPE = 'application/pdf';
