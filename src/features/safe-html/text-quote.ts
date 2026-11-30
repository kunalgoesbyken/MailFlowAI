import { QUOTE_MARKER, isAttribution, isOriginalMessageMarker } from '@/features/voice/quote-markers';
import { splitQuote } from '@/features/mail/compose/reply-compose';

const LINE_BREAK = '\n';

const offsetOfLine = (lines: string[], index: number): number => lines.slice(0, index).join(LINE_BREAK).length;

const trailingQuoteStart = (lines: string[]): number => {
  let start = lines.length;
  let sawQuote = false;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (line.startsWith(QUOTE_MARKER)) sawQuote = true;
    else if (line !== '') break;
    start = i;
  }
  if (!sawQuote) return -1;
  const previous = lines[start - 1];
  return previous !== undefined && isAttribution(previous) ? start - 1 : start;
};

export const splitTextQuote = (body: string): { own: string; quoted: string } => {
  const app = splitQuote(body);
  const lines = body.split(LINE_BREAK);
  const candidates: number[] = [];
  if (app.quoted) candidates.push(app.own.length);

  const marker = lines.findIndex(isOriginalMessageMarker);
  if (marker !== -1) candidates.push(offsetOfLine(lines, marker));

  const lineStart = trailingQuoteStart(lines);
  if (lineStart !== -1) candidates.push(offsetOfLine(lines, lineStart));

  const at = Math.min(...candidates);
  if (!candidates.length || body.slice(0, at).trim() === '') return { own: body, quoted: '' };
  return { own: body.slice(0, at).trimEnd(), quoted: body.slice(at) };
};
