import type { MailtoTarget, UnsubscribeAction, UnsubscribeInfo } from './types';

export const ONE_CLICK_VALUE = 'List-Unsubscribe=One-Click';

const MAX_ADDRESS_LENGTH = 254;
const MAX_SUBJECT_LENGTH = 200;
const MAX_BODY_LENGTH = 1000;
const DEFAULT_SUBJECT = 'unsubscribe';
const FORBIDDEN_ADDRESS_CHARS = new Set(['<', '>', ',', ';', '"', '\\']);

const angleTokens = (value: string): string[] => {
  const tokens: string[] = [];
  let position = 0;
  for (;;) {
    const open = value.indexOf('<', position);
    if (open === -1) return tokens;
    const close = value.indexOf('>', open + 1);
    if (close === -1) return tokens;
    tokens.push(value.slice(open + 1, close).trim());
    position = close + 1;
  }
};

const isSafeAddress = (address: string): boolean => {
  if (address.length === 0 || address.length > MAX_ADDRESS_LENGTH) return false;
  const at = address.indexOf('@');
  if (at < 1 || at !== address.lastIndexOf('@') || at === address.length - 1) return false;
  return Array.from(address).every(
    (char) => char.charCodeAt(0) > 0x20 && char.charCodeAt(0) !== 0x7f && !FORBIDDEN_ADDRESS_CHARS.has(char)
  );
};

const singleLine = (value: string, max: number): string =>
  Array.from(value)
    .map((char) => (char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f ? ' ' : char))
    .join('')
    .trim()
    .slice(0, max);

const mailtoParam = (url: URL, name: string): string => {
  for (const pair of url.search.slice(1).split('&')) {
    const equals = pair.indexOf('=');
    if (equals === -1 || pair.slice(0, equals).toLowerCase() !== name) continue;
    try {
      return decodeURIComponent(pair.slice(equals + 1));
    } catch {
      return '';
    }
  }
  return '';
};

const firstRecipient = (encoded: string): string | null => {
  try {
    return decodeURIComponent(encoded).split(',')[0].trim();
  } catch {
    return null;
  }
};

const parseMailto = (url: URL): MailtoTarget | null => {
  const to = firstRecipient(url.pathname) || mailtoParam(url, 'to').split(',')[0].trim();
  if (!isSafeAddress(to)) return null;
  return {
    to,
    subject: singleLine(mailtoParam(url, 'subject'), MAX_SUBJECT_LENGTH) || DEFAULT_SUBJECT,
    body: mailtoParam(url, 'body').slice(0, MAX_BODY_LENGTH),
  };
};

export const parseListUnsubscribe = (value?: string, postValue?: string): UnsubscribeInfo | null => {
  if (!value) return null;

  const info: UnsubscribeInfo = { oneClick: false };
  for (const token of angleTokens(value)) {
    let url: URL;
    try {
      url = new URL(token);
    } catch {
      continue;
    }
    if (url.protocol === 'https:') info.httpsUrl ??= token;
    else if (url.protocol === 'http:') info.httpUrl ??= token;
    else if (url.protocol === 'mailto:') {
      const mailto = parseMailto(url);
      if (mailto) info.mailto ??= mailto;
    }
  }

  if (!info.httpsUrl && !info.httpUrl && !info.mailto) return null;
  info.oneClick = !!info.httpsUrl && postValue?.trim().toLowerCase() === ONE_CLICK_VALUE.toLowerCase();
  return info;
};

export const resolveUnsubscribeAction = (info: UnsubscribeInfo | null): UnsubscribeAction | null => {
  if (!info) return null;
  if (info.oneClick && info.httpsUrl) return { kind: 'one-click', url: info.httpsUrl };
  if (info.mailto) return { kind: 'mailto', target: info.mailto };
  const page = info.httpsUrl ?? info.httpUrl;
  return page ? { kind: 'page', url: page } : null;
};
