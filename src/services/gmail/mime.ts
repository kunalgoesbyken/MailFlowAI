export type MimeAttachment = {
  filename: string;
  mimeType: string;
  data: Blob;
};

export const MAX_SEND_ATTACHMENT_BYTES = 18_000_000;
export const DEFAULT_MIME_TYPE = 'application/octet-stream';
export const DEFAULT_FILENAME = 'attachment';

const MAX_FILENAME_LENGTH = 180;
const CRLF = '\r\n';
const BASE64_LINE_LENGTH = 76;
const BASE64_LINE_BYTES = 57;
const BASE64_CHUNK_BYTES = BASE64_LINE_BYTES * 1024;
const ENCODE_CHUNK_SIZE = 0x8000;
const HEADER_PARAM_SEGMENT = 60;
const PRINTABLE_ASCII_MIN = 0x20;
const PRINTABLE_ASCII_MAX = 0x7e;
const ASCII_LIMIT = 0x80;
const FALLBACK_CHAR = '_';
const UNSAFE_FILENAME_CHARS = new Set(['/', '\\']);
const UNSAFE_QUOTED_CHARS = new Set(['"', '\\']);
const MIME_TOKEN_CHARS = new Set('abcdefghijklmnopqrstuvwxyz0123456789!#$&^_.+-');
const ATTR_CHARS = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$&+-.^_`|~');
const FORMAT_CONTROLS = new Set([0x2028, 0x2029, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]);

const isControl = (code: number): boolean =>
  code < PRINTABLE_ASCII_MIN || code === 0x7f || (code >= 0x80 && code < 0xa0) || FORMAT_CONTROLS.has(code);

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += ENCODE_CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(i, i + ENCODE_CHUNK_SIZE));
  }
  return btoa(binary);
};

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

export const cleanFilename = (name: string): string => {
  const cleaned = Array.from(name)
    .filter((char) => !isControl(char.codePointAt(0) ?? 0))
    .map((char) => (UNSAFE_FILENAME_CHARS.has(char) ? FALLBACK_CHAR : char))
    .slice(0, MAX_FILENAME_LENGTH)
    .join('')
    .trim();
  return cleaned || DEFAULT_FILENAME;
};

export const sanitizeMimeType = (value: string): string => {
  const parts = value.trim().toLowerCase().split('/');
  const valid =
    parts.length === 2 && parts.every((part) => part.length > 0 && Array.from(part).every((char) => MIME_TOKEN_CHARS.has(char)));
  return valid ? parts.join('/') : DEFAULT_MIME_TYPE;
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
  let current = '';
  for (const token of tokens) {
    if (current.length + token.length > HEADER_PARAM_SEGMENT) {
      segments.push(current);
      current = '';
    }
    current += token;
  }
  if (current) segments.push(current);

  return segments
    .map((segment, index) => `${param}*${index}*=${index === 0 ? prefix : ''}${segment}`)
    .join(`;${CRLF} `);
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
