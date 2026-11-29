const HTML_DROP_SELECTOR = 'blockquote, .gmail_quote, .gmail_signature, .moz-cite-prefix, .yahoo_quoted, script, style';
const HTML_BLOCK_SELECTOR = 'p, div, li, tr, h1, h2, h3, h4, h5, h6';

export const htmlToText = (html: string): string => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll(HTML_DROP_SELECTOR).forEach((node) => node.remove());
  doc.querySelectorAll('br').forEach((node) => node.replaceWith('\n'));
  doc.querySelectorAll(HTML_BLOCK_SELECTOR).forEach((node) => node.append('\n'));
  return doc.body.textContent ?? '';
};
