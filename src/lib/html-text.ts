const UNSAFE_SELECTOR = 'script, style';
const QUOTED_HISTORY_SELECTOR = 'blockquote, .gmail_quote, .gmail_signature, .moz-cite-prefix, .yahoo_quoted';
const BLOCK_SELECTOR = 'p, div, li, tr, h1, h2, h3, h4, h5, h6';

const textWithout = (html: string, dropSelector: string): string => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll(dropSelector).forEach((node) => node.remove());
  doc.querySelectorAll('br').forEach((node) => node.replaceWith('\n'));
  doc.querySelectorAll(BLOCK_SELECTOR).forEach((node) => node.append('\n'));
  return doc.body.textContent ?? '';
};

export const htmlToText = (html: string): string => textWithout(html, UNSAFE_SELECTOR);

export const htmlToOwnText = (html: string): string => textWithout(html, `${QUOTED_HISTORY_SELECTOR}, ${UNSAFE_SELECTOR}`);
