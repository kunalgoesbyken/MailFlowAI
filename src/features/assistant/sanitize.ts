const TRUNCATION_MARK = '...[truncated]';
const HTML_INPUT_LIMIT = 200_000;

const HTML_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

export const sanitizeText = (value: unknown, max: number): string => {
  if (typeof value !== 'string') return '';
  const cleaned = value
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{C}\n\t]/gu, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned.length > max ? `${cleaned.slice(0, max)}${TRUNCATION_MARK}` : cleaned;
};

export const sanitizeLine = (value: unknown, max: number): string =>
  sanitizeText(value, max).replace(/\s+/g, ' ');

export const htmlToText = (html: string): string =>
  html
    .slice(0, HTML_INPUT_LIMIT)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (entity) => HTML_ENTITIES[entity] ?? entity);
