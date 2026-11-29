import { HttpError } from './http-error';

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const readJsonBody = async (req: Request, maxBytes: number): Promise<unknown> => {
  if (Number(req.headers.get('content-length')) > maxBytes) {
    throw new HttpError(413, 'Request body too large');
  }

  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, 'Missing request body');

  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new HttpError(413, 'Request body too large');
    }
    chunks.push(value);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
};
