const ENCODE_CHUNK_SIZE = 0x8000;
const PADDING = '=';
const BLOCK_LENGTH = 4;

const toUrlAlphabet = (base64: string): string =>
  base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const fromUrlAlphabet = (base64Url: string): string => {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  return base64.padEnd(Math.ceil(base64.length / BLOCK_LENGTH) * BLOCK_LENGTH, PADDING);
};

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += ENCODE_CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(i, i + ENCODE_CHUNK_SIZE));
  }
  return btoa(binary);
};

export const toBase64 = (text: string): string => bytesToBase64(new TextEncoder().encode(text));

export const bytesToBase64Url = (bytes: Uint8Array): string => toUrlAlphabet(bytesToBase64(bytes));

export const toBase64Url = (text: string): string => bytesToBase64Url(new TextEncoder().encode(text));

export const base64UrlToBytes = (base64Url: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(fromUrlAlphabet(base64Url)), (char) => char.charCodeAt(0));

export const base64UrlDecode = (base64Url: string): string => {
  try {
    return new TextDecoder().decode(base64UrlToBytes(base64Url));
  } catch {
    return base64Url;
  }
};
