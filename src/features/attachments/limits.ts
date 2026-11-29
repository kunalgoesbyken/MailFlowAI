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

const UNIT_STEP = 1000;
const UNIT_SYMBOLS = ['B', 'kB', 'MB', 'GB'];

const wholeNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatBytes = (bytes: number): string => {
  let value = bytes;
  let unit = 0;
  while (value >= UNIT_STEP && unit < UNIT_SYMBOLS.length - 1) {
    value /= UNIT_STEP;
    unit++;
  }
  const number = unit === 0 ? wholeNumber : oneDecimal;
  return `${number.format(value)} ${UNIT_SYMBOLS[unit]}`;
};
