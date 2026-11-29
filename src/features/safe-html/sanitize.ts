import DOMPurify, { type Config } from 'dompurify';
import { TRACKER_MAX_SIZE_PX, isTrackerUrl } from './trackers';

export type SanitizedHtml = {
  body: string;
  blockedImages: number;
  trackers: number;
  hasQuote: boolean;
  hasCustomColors: boolean;
};

export type InlineImages = ReadonlyMap<string, string>;

export const NO_INLINE_IMAGES: InlineImages = new Map();
export const MAX_HTML_CHARS = 1_500_000;
export const QUOTE_ATTR = 'data-mf-quote';

const REMOTE_PREFIXES = ['http://', 'https://', '//'];
const PROTOCOL_RELATIVE = '//';
const DATA_PREFIX = 'data:';
const CID_SCHEME = 'cid:';
const LINK_REL = 'noopener noreferrer nofollow';
const QUOTE_SELECTORS = ['.gmail_quote', 'blockquote[type="cite"]', '.yahoo_quoted', '.moz-cite-prefix', '#divRplyFwdMsg', '#appendonsend'];
const TRAILING_QUOTE_SELECTORS = ['#divRplyFwdMsg', '#appendonsend'];
const CUSTOM_COLOR_SELECTOR = 'style, [bgcolor], [color], [style*="color"], [style*="background"]';
const SRCSET_ELEMENTS = 'img[srcset], source[srcset]';
const REMOTE_IMAGE_ATTRIBUTES = [
  { selector: '[background]', attribute: 'background' },
  { selector: 'video[poster]', attribute: 'poster' },
  { selector: 'image', attribute: 'href' },
  { selector: 'image', attribute: 'xlink:href' },
];
const REMOTE_CSS_URL = /url\(\s*['"]?\s*(?:https?:)?\/\//i;

const PURIFY_CONFIG: Config & { RETURN_DOM: true } = {
  RETURN_DOM: true,
  FORCE_BODY: true,
  ALLOW_DATA_ATTR: false,
  ADD_ATTR: ['target'],
  FORBID_TAGS: ['form', 'input', 'button', 'select', 'option', 'textarea', 'meta', 'link', 'base', 'iframe', 'frame', 'frameset', 'object', 'embed', 'portal'],
  FORBID_ATTR: ['autofocus', 'formaction', 'ping', 'srcdoc'],
};

let purifier: ReturnType<typeof DOMPurify> | null = null;

const getPurifier = (): ReturnType<typeof DOMPurify> => {
  purifier ??= DOMPurify(window);
  return purifier;
};

const toRemoteUrl = (value: string | null): URL | null => {
  const trimmed = value?.trim() ?? '';
  const lower = trimmed.toLowerCase();
  if (!REMOTE_PREFIXES.some((prefix) => lower.startsWith(prefix))) return null;
  try {
    return new URL(lower.startsWith(PROTOCOL_RELATIVE) ? `https:${trimmed}` : trimmed);
  } catch {
    return null;
  }
};

const pixels = (value: string | null): number | null => {
  if (value === null || value.trim() === '') return null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const isTinyOrHidden = (img: HTMLElement): boolean => {
  const width = pixels(img.getAttribute('width')) ?? pixels(img.style.width);
  const height = pixels(img.getAttribute('height')) ?? pixels(img.style.height);
  const tiny = (width !== null && height !== null && width <= TRACKER_MAX_SIZE_PX && height <= TRACKER_MAX_SIZE_PX) || width === 0 || height === 0;
  const hidden = img.style.display === 'none' || img.style.visibility === 'hidden' || img.style.opacity === '0';
  return tiny || hidden;
};

const hardenLinks = (root: Element): void => {
  for (const link of Array.from(root.querySelectorAll('a, area'))) {
    if (link.hasAttribute('href')) {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', LINK_REL);
    } else {
      link.removeAttribute('target');
    }
  }
};

export const contentIdFromSrc = (src: string): string | null => {
  const trimmed = src.trim();
  if (!trimmed.toLowerCase().startsWith(CID_SCHEME)) return null;
  const id = trimmed.slice(CID_SCHEME.length);
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
};

const inlineSource = (src: string | null, inlineImages: InlineImages): string | undefined => {
  const contentId = src === null ? null : contentIdFromSrc(src);
  return contentId === null ? undefined : inlineImages.get(contentId);
};

const filterImages = (
  root: Element,
  allowRemoteImages: boolean,
  inlineImages: InlineImages
): { blockedImages: number; trackers: number } => {
  let blockedImages = 0;
  let trackers = 0;

  for (const img of Array.from(root.querySelectorAll('img'))) {
    const src = img.getAttribute('src');
    const remote = toRemoteUrl(src);
    const inline = inlineSource(src, inlineImages);
    if (remote && (isTrackerUrl(remote) || isTinyOrHidden(img))) {
      img.remove();
      trackers++;
    } else if (remote && !allowRemoteImages) {
      img.removeAttribute('src');
      blockedImages++;
    } else if (inline) {
      img.setAttribute('src', inline);
    } else if (!remote && !src?.trim().toLowerCase().startsWith(DATA_PREFIX)) {
      img.removeAttribute('src');
    }
  }

  if (!allowRemoteImages) {
    for (const element of Array.from(root.querySelectorAll(SRCSET_ELEMENTS))) element.removeAttribute('srcset');
    blockedImages += stripRemoteAttributes(root) + countRemoteCssImages(root);
  }

  return { blockedImages, trackers };
};

const stripRemoteAttributes = (root: Element): number => {
  let stripped = 0;
  for (const { selector, attribute } of REMOTE_IMAGE_ATTRIBUTES) {
    for (const element of Array.from(root.querySelectorAll(selector))) {
      if (!toRemoteUrl(element.getAttribute(attribute))) continue;
      element.removeAttribute(attribute);
      stripped++;
    }
  }
  return stripped;
};

export const hasRemoteCssUrl = (css: string): boolean => REMOTE_CSS_URL.test(css);

const countRemoteCssImages = (root: Element): number =>
  Array.from(root.querySelectorAll('[style], style')).filter((element) =>
    hasRemoteCssUrl(element.tagName === 'STYLE' ? (element.textContent ?? '') : (element.getAttribute('style') ?? ''))
  ).length;

const markQuotes = (root: Element): boolean => {
  const marked: Element[] = [];
  const mark = (element: Element) => {
    if (element.closest(`[${QUOTE_ATTR}]`)) return;
    element.setAttribute(QUOTE_ATTR, '');
    marked.push(element);
  };

  for (const element of Array.from(root.querySelectorAll(QUOTE_SELECTORS.join(', ')))) {
    mark(element);
    if (!TRAILING_QUOTE_SELECTORS.some((selector) => element.matches(selector))) continue;
    if (element.previousElementSibling?.tagName === 'HR') mark(element.previousElementSibling);
    for (let next = element.nextElementSibling; next; next = next.nextElementSibling) mark(next);
  }

  if (!marked.length) return false;

  const visible = root.cloneNode(true) as Element;
  for (const element of Array.from(visible.querySelectorAll(`[${QUOTE_ATTR}]`))) element.remove();
  if (visible.textContent?.trim() || visible.querySelector('img')) return true;

  for (const element of marked) element.removeAttribute(QUOTE_ATTR);
  return false;
};

export const sanitizeEmailHtml = (
  html: string,
  allowRemoteImages: boolean,
  inlineImages: InlineImages = NO_INLINE_IMAGES
): SanitizedHtml => {
  const root = getPurifier().sanitize(html, PURIFY_CONFIG);
  hardenLinks(root);
  const { blockedImages, trackers } = filterImages(root, allowRemoteImages, inlineImages);
  const hasQuote = markQuotes(root);
  const hasCustomColors = root.querySelector(CUSTOM_COLOR_SELECTOR) !== null;
  return { body: root.innerHTML, blockedImages, trackers, hasQuote, hasCustomColors };
};
