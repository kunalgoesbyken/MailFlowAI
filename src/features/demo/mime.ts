import type { GmailHeader } from '@/types/email';
import { base64UrlToBytes } from '@/lib/utils';
import { bytesToBase64Url } from '@/services/gmail/base64';
import { headerOf, type DemoFile } from './model';

type ParsedMessage = { headers: GmailHeader[]; body: string; files: DemoFile[] };

type Part = { headers: GmailHeader[]; content: string };

type HeaderParams = { value: string; params: Map<string, string> };

const CRLF = '\r\n';
const HEADER_SEPARATOR = CRLF + CRLF;
const FOLDED_LINE_STARTS = [' ', '\t'];
const ENCODED_WORD_PREFIX = '=?utf-8?b?';
const ENCODED_WORD_SUFFIX = '?=';
const MULTIPART_PREFIX = 'multipart/';
const BASE64_ENCODING = 'base64';
const DEFAULT_FILE_TYPE = 'application/octet-stream';
const PARAM_SEPARATOR = ';';
const QUOTE = '"';
const CHARSET_SEPARATOR = "''";
const BOUNDARY_MARK = '--';
const WHITESPACE = /\s+/g;

const textDecoder = new TextDecoder();

const decodeEncodedWord = (value: string): string =>
  value.toLowerCase().startsWith(ENCODED_WORD_PREFIX) && value.endsWith(ENCODED_WORD_SUFFIX)
    ? textDecoder.decode(base64UrlToBytes(value.slice(ENCODED_WORD_PREFIX.length, -ENCODED_WORD_SUFFIX.length)))
    : value;

const parseHeaders = (head: string): GmailHeader[] => {
  const headers: GmailHeader[] = [];
  for (const line of head.split(CRLF)) {
    const previous = headers[headers.length - 1];
    if (previous && FOLDED_LINE_STARTS.some((start) => line.startsWith(start))) {
      previous.value += ` ${line.trim()}`;
      continue;
    }
    const colon = line.indexOf(':');
    if (colon > 0) headers.push({ name: line.slice(0, colon).trim(), value: line.slice(colon + 1).trim() });
  }
  return headers.map(({ name, value }) => ({ name, value: decodeEncodedWord(value) }));
};

const splitPart = (raw: string): Part => {
  const split = raw.indexOf(HEADER_SEPARATOR);
  if (split === -1) return { headers: parseHeaders(raw), content: '' };
  return { headers: parseHeaders(raw.slice(0, split)), content: raw.slice(split + HEADER_SEPARATOR.length) };
};

const unquote = (value: string): string =>
  value.length > 1 && value.startsWith(QUOTE) && value.endsWith(QUOTE) ? value.slice(1, -1) : value;

const splitOutsideQuotes = (value: string): string[] => {
  const tokens: string[] = [];
  let current = '';
  let quoted = false;
  for (const char of value) {
    if (char === QUOTE) quoted = !quoted;
    if (char === PARAM_SEPARATOR && !quoted) {
      tokens.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  tokens.push(current.trim());
  return tokens;
};

const headerParams = (headers: GmailHeader[], name: string): HeaderParams => {
  const [value = '', ...rest] = splitOutsideQuotes(headerOf(headers, name));
  const params = new Map<string, string>();
  for (const token of rest) {
    const equals = token.indexOf('=');
    if (equals > 0) params.set(token.slice(0, equals).trim().toLowerCase(), unquote(token.slice(equals + 1).trim()));
  }
  return { value: value.toLowerCase(), params };
};

const decodeExtendedValue = (value: string): string => {
  const charsetEnd = value.indexOf(CHARSET_SEPARATOR);
  const encoded = charsetEnd === -1 ? value : value.slice(charsetEnd + CHARSET_SEPARATOR.length);
  try {
    return decodeURIComponent(encoded);
  } catch {
    return encoded;
  }
};

const continuedValue = (params: Map<string, string>, name: string): string => {
  const pieces: string[] = [];
  for (let index = 0; params.has(`${name}*${index}*`); index++) pieces.push(params.get(`${name}*${index}*`) ?? '');
  return pieces.join('');
};

const filenameOf = (headers: GmailHeader[]): string => {
  const { params } = headerParams(headers, 'Content-Disposition');
  const extended = params.get('filename*') || continuedValue(params, 'filename');
  if (extended) return decodeExtendedValue(extended);
  return params.get('filename') || headerParams(headers, 'Content-Type').params.get('name') || '';
};

const contentBytes = ({ headers, content }: Part): Uint8Array => {
  const encoding = headerOf(headers, 'Content-Transfer-Encoding').toLowerCase();
  return encoding === BASE64_ENCODING ? base64UrlToBytes(content.replace(WHITESPACE, '')) : new TextEncoder().encode(content);
};

const splitMultipart = (content: string, boundary: string): Part[] =>
  content
    .split(`${BOUNDARY_MARK}${boundary}`)
    .slice(1)
    .filter((segment) => !segment.startsWith(BOUNDARY_MARK))
    .map((segment) => splitPart(segment.startsWith(CRLF) ? segment.slice(CRLF.length) : segment));

const toFile = (part: Part, filename: string): DemoFile => {
  const bytes = contentBytes(part);
  const mimeType = headerParams(part.headers, 'Content-Type').value || DEFAULT_FILE_TYPE;
  return { filename, mimeType, data: bytesToBase64Url(bytes), size: bytes.length };
};

const multipartOf = (part: Part): Part[] | null => {
  const { value, params } = headerParams(part.headers, 'Content-Type');
  const boundary = params.get('boundary');
  return value.startsWith(MULTIPART_PREFIX) && boundary ? splitMultipart(part.content, boundary) : null;
};

export const parseMessage = (raw: string): ParsedMessage => {
  const message = splitPart(raw);
  const parts = multipartOf(message);
  if (!parts) return { headers: message.headers, body: textDecoder.decode(contentBytes(message)), files: [] };

  const files: DemoFile[] = [];
  let body: string | null = null;
  for (const part of parts) {
    const filename = filenameOf(part.headers);
    if (filename) files.push(toFile(part, filename));
    else body ??= textDecoder.decode(contentBytes(part));
  }
  return { headers: message.headers, body: body ?? '', files };
};

export const parseUpload = (content: string, contentType: string): { metadata: unknown; raw: string } | null => {
  const parts = multipartOf({ headers: [{ name: 'Content-Type', value: contentType }], content });
  const [metadata, message] = parts ?? [];
  if (!metadata || !message) return null;
  try {
    return { metadata: JSON.parse(metadata.content), raw: message.content };
  } catch {
    return null;
  }
};
