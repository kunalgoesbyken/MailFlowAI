import type { Email } from '@/types/email';
import { htmlToOwnText } from '@/lib/html-text';
import { splitQuote } from '@/features/mail/compose/reply-compose';
import { cleanMultiline, stripUnsafe } from './text';

const QUOTE_MARKER = '>';
const SIGNATURE_DELIMITER = '--';
const ATTRIBUTION_ENDINGS = [':', '：'];
const ORIGINAL_MESSAGE_FENCE = '-----';
const OUTLOOK_RULE_CHAR = '_';
const OUTLOOK_RULE_MIN_LENGTH = 20;

const isSignatureDelimiter = (line: string): boolean => line.trimEnd() === SIGNATURE_DELIMITER;

const isOriginalMessageMarker = (line: string): boolean => {
  const trimmed = line.trim();
  const title = trimmed.slice(ORIGINAL_MESSAGE_FENCE.length, -ORIGINAL_MESSAGE_FENCE.length);
  const fenced =
    trimmed.startsWith(ORIGINAL_MESSAGE_FENCE) &&
    trimmed.endsWith(ORIGINAL_MESSAGE_FENCE) &&
    Array.from(title).some((char) => char !== ORIGINAL_MESSAGE_FENCE[0] && char.trim() !== '');
  const rule = trimmed.length >= OUTLOOK_RULE_MIN_LENGTH && Array.from(trimmed).every((char) => char === OUTLOOK_RULE_CHAR);
  return fenced || rule;
};

const isAttribution = (line: string): boolean => {
  const trimmed = line.trimEnd();
  return ATTRIBUTION_ENDINGS.some((ending) => trimmed.endsWith(ending));
};

const ownLines = (text: string): string[] => {
  const lines = splitQuote(text).own.split('\n');
  const cutAt = lines.findIndex((line) => isSignatureDelimiter(line) || isOriginalMessageMarker(line));
  return cutAt === -1 ? lines : lines.slice(0, cutAt);
};

export const stripQuotedAndSignature = (text: string): string => {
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
