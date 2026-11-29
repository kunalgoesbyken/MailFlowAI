import { splitQuote } from '@/features/mail/compose/reply-compose';

const QUOTE_PREFIX = '>';
const ATTRIBUTION_SUFFIX = ':';
const ORIGINAL_MESSAGE_MARKER = '-----Original Message-----';

const trailingQuoteStart = (lines: string[]): number => {
  let start = lines.length;
  let sawQuote = false;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (line.startsWith(QUOTE_PREFIX)) sawQuote = true;
    else if (line !== '') break;
    start = i;
  }
  if (!sawQuote) return -1;
  const previous = lines[start - 1]?.trim();
  return previous?.endsWith(ATTRIBUTION_SUFFIX) ? start - 1 : start;
};

export const splitTextQuote = (body: string): { own: string; quoted: string } => {
  const app = splitQuote(body);
  const candidates: number[] = [];
  if (app.quoted) candidates.push(app.own.length);

  const marker = body.indexOf(ORIGINAL_MESSAGE_MARKER);
  if (marker !== -1) candidates.push(marker);

  const lines = body.split('\n');
  const lineStart = trailingQuoteStart(lines);
  if (lineStart !== -1) candidates.push(lines.slice(0, lineStart).join('\n').length);

  const at = Math.min(...candidates);
  if (!candidates.length || body.slice(0, at).trim() === '') return { own: body, quoted: '' };
  return { own: body.slice(0, at).trimEnd(), quoted: body.slice(at) };
};
