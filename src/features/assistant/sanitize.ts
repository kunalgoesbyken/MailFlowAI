import { INVISIBLE_CHARS, truncateText } from '@/lib/prompt';

const TRUNCATION_MARK = '...[truncated]';
const HTML_INPUT_LIMIT = 200_000;

const NAMED_ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const HTML_ENTITY = /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi;
const MAX_CODE_POINT = 0x10ffff;
const SURROGATES = { first: 0xd800, last: 0xdfff };

const isEncodableCodePoint = (point: number): boolean =>
  point > 0 && point <= MAX_CODE_POINT && (point < SURROGATES.first || point > SURROGATES.last);

const decodeEntity = (entity: string, code: string): string => {
  if (!code.startsWith('#')) return NAMED_ENTITIES[code.toLowerCase()] ?? entity;
  const isHex = code[1].toLowerCase() === 'x';
  const point = Number.parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10);
  return isEncodableCodePoint(point) ? String.fromCodePoint(point) : entity;
};

export const sanitizeText = (value: unknown, max: number): string => {
  if (typeof value !== 'string') return '';
  const cleaned = value
    .replace(/\r\n?/g, '\n')
    .replace(INVISIBLE_CHARS, (char) => (char === '\n' || char === '\t' ? char : ''))
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned.length > max ? `${truncateText(cleaned, max)}${TRUNCATION_MARK}` : cleaned;
};

export const sanitizeLine = (value: unknown, max: number): string =>
  sanitizeText(value, max).replace(/\s+/g, ' ');

export const htmlToText = (html: string): string =>
  html
    .slice(0, HTML_INPUT_LIMIT)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(HTML_ENTITY, decodeEntity);
