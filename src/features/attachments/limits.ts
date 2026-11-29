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

const UNIT_FORMATS = (['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const).map(
  (unit, index) =>
    new Intl.NumberFormat(undefined, { style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: index === 0 ? 0 : 1 })
);

export const formatBytes = (bytes: number): string => {
  let value = bytes;
  let unit = 0;
  while (value >= UNIT_STEP && unit < UNIT_FORMATS.length - 1) {
    value /= UNIT_STEP;
    unit++;
  }
  return UNIT_FORMATS[unit].format(value);
};
