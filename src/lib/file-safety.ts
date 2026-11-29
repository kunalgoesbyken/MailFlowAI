export const DEFAULT_MIME_TYPE = 'application/octet-stream';
const DEFAULT_FILENAME = 'attachment';

const MAX_FILENAME_LENGTH = 180;
export const PRINTABLE_ASCII_MIN = 0x20;
const PATH_SEPARATORS = ['/', '\\'];
const DOT = '.';
const MIME_TOKEN_CHARS = new Set('abcdefghijklmnopqrstuvwxyz0123456789!#$&^_.+-');
const FORMAT_CONTROLS = new Set([0x2028, 0x2029, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]);

export const isControl = (code: number): boolean =>
  code < PRINTABLE_ASCII_MIN || code === 0x7f || (code >= 0x80 && code < 0xa0) || FORMAT_CONTROLS.has(code);

const lastPathSegment = (name: string): string =>
  name.slice(Math.max(...PATH_SEPARATORS.map((separator) => name.lastIndexOf(separator))) + 1);

const isOnlyDots = (name: string): boolean => Array.from(name).every((char) => char === DOT);

export const cleanFilename = (name: string): string => {
  const cleaned = Array.from(lastPathSegment(name))
    .filter((char) => !isControl(char.codePointAt(0) ?? 0))
    .slice(0, MAX_FILENAME_LENGTH)
    .join('')
    .trim();
  return cleaned && !isOnlyDots(cleaned) ? cleaned : DEFAULT_FILENAME;
};

export const sanitizeMimeType = (value: string): string => {
  const parts = value.trim().toLowerCase().split('/');
  const valid =
    parts.length === 2 && parts.every((part) => part.length > 0 && Array.from(part).every((char) => MIME_TOKEN_CHARS.has(char)));
  return valid ? parts.join('/') : DEFAULT_MIME_TYPE;
};
