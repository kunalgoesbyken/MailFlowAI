import type { Email } from '@/types/email';
import { cleanMultiline, stripUnsafe } from './text';

const QUOTE_MARKER = '>';
const SIGNATURE_DELIMITER = '--';
const ATTRIBUTION_END = ':';
const HTML_DROP_SELECTOR = 'blockquote, .gmail_quote, .gmail_signature, script, style';
const HTML_BLOCK_SELECTOR = 'p, div, li, tr, h1, h2, h3, h4, h5, h6';

const htmlToText = (html: string): string => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll(HTML_DROP_SELECTOR).forEach((node) => node.remove());
  doc.querySelectorAll('br').forEach((node) => node.replaceWith('\n'));
  doc.querySelectorAll(HTML_BLOCK_SELECTOR).forEach((node) => node.append('\n'));
  return doc.body.textContent ?? '';
};

export const stripQuotedAndSignature = (text: string): string => {
  const lines = text.split('\n');

  const signatureAt = lines.findIndex((line) => line.trimEnd() === SIGNATURE_DELIMITER);
  const withoutSignature = signatureAt === -1 ? lines : lines.slice(0, signatureAt);

  const quoteAt = withoutSignature.findIndex((line) => line.trimStart().startsWith(QUOTE_MARKER));
  if (quoteAt === -1) return withoutSignature.join('\n').trim();

  let end = quoteAt;
  while (end > 0 && withoutSignature[end - 1].trim() === '') end -= 1;
  if (end > 0 && withoutSignature[end - 1].trimEnd().endsWith(ATTRIBUTION_END)) end -= 1;
  return withoutSignature.slice(0, end).join('\n').trim();
};

export const cleanedBody = (email: Pick<Email, 'body' | 'bodyIsHtml'>, max: number): string => {
  const plain = email.bodyIsHtml ? htmlToText(email.body) : email.body;
  return cleanMultiline(stripQuotedAndSignature(stripUnsafe(plain)), max);
};
