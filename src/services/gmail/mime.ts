import { bytesToBase64 } from '@/lib/base64';
import { PRINTABLE_ASCII_MIN, cleanFilename, sanitizeMimeType } from '@/lib/file-safety';

export { DEFAULT_MIME_TYPE, cleanFilename } from '@/lib/file-safety';

export type MimeAttachment = {
  filename: string;
  mimeType: string;
  data: Blob;
};

export const MAX_SEND_ATTACHMENT_BYTES = 18_000_000;

const CRLF = '\r\n';
const BASE64_LINE_LENGTH = 76;
const BASE64_LINE_BYTES = 57;
const BASE64_CHUNK_BYTES = BASE64_LINE_BYTES * 1024;
const HEADER_PARAM_SEGMENT = 60;
const PRINTABLE_ASCII_MAX = 0x7e;
const ASCII_LIMIT = 0x80;
const FALLBACK_CHAR = '_';
const UNSAFE_QUOTED_CHARS = new Set(['"', '\\']);
const ATTR_CHARS = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$&+-.^_`|~');

const base64Lines = (bytes: Uint8Array): string[] => {
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK_BYTES) {
    const encoded = bytesToBase64(bytes.subarray(offset, offset + BASE64_CHUNK_BYTES));
    let chunk = '';
    for (let i = 0; i < encoded.length; i += BASE64_LINE_LENGTH) {
      chunk += encoded.slice(i, i + BASE64_LINE_LENGTH) + CRLF;
    }
    chunks.push(chunk);
  }
  return chunks.length ? chunks : [CRLF];
};

const asciiFallback = (name: string): string =>
  Array.from(name)
    .map((char) => {
      const code = char.codePointAt(0) ?? 0;
      const printable = code >= PRINTABLE_ASCII_MIN && code <= PRINTABLE_ASCII_MAX;
      return printable && !UNSAFE_QUOTED_CHARS.has(char) ? char : FALLBACK_CHAR;
    })
    .join('');

const percentEncodeTokens = (value: string): string[] =>
  Array.from(new TextEncoder().encode(value), (byte) => {
    const char = String.fromCharCode(byte);
    return byte < ASCII_LIMIT && ATTR_CHARS.has(char) ? char : `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
  });

const extendedParam = (param: string, value: string): string => {
  const tokens = percentEncodeTokens(value);
  const prefix = "UTF-8''";
  if (tokens.join('').length <= HEADER_PARAM_SEGMENT) return `${param}*=${prefix}${tokens.join('')}`;

  const segments: string[] = [];
  let current = prefix;
  for (const token of tokens) {
    if (current.length + token.length > HEADER_PARAM_SEGMENT) {
      segments.push(current);
      current = '';
    }
    current += token;
  }
  if (current) segments.push(current);

  return segments.map((segment, index) => `${param}*${index}*=${segment}`).join(`;${CRLF} `);
};

const attachmentHeaders = (attachment: MimeAttachment): string[] => {
  const filename = cleanFilename(attachment.filename);
  const fallback = asciiFallback(filename);
  return [
    `Content-Type: ${sanitizeMimeType(attachment.mimeType)}; name="${fallback}"`,
    `Content-Disposition: attachment; filename="${fallback}";${CRLF} ${extendedParam('filename', filename)}`,
    'Content-Transfer-Encoding: base64',
  ];
};

export const totalAttachmentBytes = (attachments: { data: Blob }[]): number =>
  attachments.reduce((sum, attachment) => sum + attachment.data.size, 0);

export const buildMultipartMessage = async (
  headers: string[],
  body: string,
  attachments: MimeAttachment[]
): Promise<Blob> => {
  const boundary = `mf_${crypto.randomUUID()}`;
  const delimiter = `--${boundary}${CRLF}`;
  const parts: string[] = [
    [...headers, `Content-Type: multipart/mixed; boundary="${boundary}"`, '', ''].join(CRLF),
    delimiter,
    ['Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', ''].join(CRLF),
    ...base64Lines(new TextEncoder().encode(body)),
  ];

  for (const attachment of attachments) {
    parts.push(delimiter, [...attachmentHeaders(attachment), '', ''].join(CRLF));
    parts.push(...base64Lines(new Uint8Array(await attachment.data.arrayBuffer())));
  }

  parts.push(`--${boundary}--${CRLF}`);
  return new Blob(parts, { type: 'message/rfc822' });
};

export const buildUploadBody = (message: Blob, metadata: Record<string, string | undefined>): { body: Blob; contentType: string } => {
  const boundary = `mf_${crypto.randomUUID()}`;
  const body = new Blob(
    [
      `--${boundary}${CRLF}Content-Type: application/json; charset=UTF-8${CRLF}${CRLF}${JSON.stringify(metadata)}${CRLF}`,
      `--${boundary}${CRLF}Content-Type: message/rfc822${CRLF}${CRLF}`,
      message,
      `${CRLF}--${boundary}--${CRLF}`,
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );
  return { body, contentType: `multipart/related; boundary=${boundary}` };
};
