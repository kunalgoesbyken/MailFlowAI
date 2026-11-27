const ENCODE_CHUNK_SIZE = 0x8000;

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += ENCODE_CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(i, i + ENCODE_CHUNK_SIZE));
  }
  return btoa(binary);
};

export const toBase64 = (text: string): string => bytesToBase64(new TextEncoder().encode(text));

export const toBase64Url = (text: string): string => {
  const base64 = toBase64(text);
  const padding = base64.indexOf('=');
  const unpadded = padding === -1 ? base64 : base64.slice(0, padding);
  return unpadded.split('+').join('-').split('/').join('_');
};
