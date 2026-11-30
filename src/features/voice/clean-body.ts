import type { Email } from '@/types/email';
import { htmlToOwnText } from '@/lib/html-text';
import { QUOTE_MARKER, isAttribution, isOriginalMessageMarker, isSignatureDelimiter } from './quote-markers';
import { splitQuote } from '@/features/mail/compose/reply-compose';
import { cleanMultiline, stripUnsafe } from './text';

const ownLines = (text: string): string[] => {
  const lines = splitQuote(text).own.split('\n');
  const cutAt = lines.findIndex((line) => isSignatureDelimiter(line) || isOriginalMessageMarker(line));
  return cutAt === -1 ? lines : lines.slice(0, cutAt);
};

const stripQuotedAndSignature = (text: string): string => {
  const lines = ownLines(text);
  const quoteAt = lines.findIndex((line) => line.trimStart().startsWith(QUOTE_MARKER));
  if (quoteAt === -1) return lines.join('\n').trim();

  let end = quoteAt;
  while (end > 0 && lines[end - 1].trim() === '') end -= 1;
  if (end > 0 && isAttribution(lines[end - 1])) end -= 1;
  return lines.slice(0, end).join('\n').trim();
};

export const cleanedBody = (email: Pick<Email, 'body' | 'bodyIsHtml'>, max: number): string => {
  const plain = email.bodyIsHtml ? htmlToOwnText(email.body) : email.body;
  return cleanMultiline(stripQuotedAndSignature(stripUnsafe(plain)), max);
};
