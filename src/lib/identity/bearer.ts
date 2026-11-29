import { HttpError } from '@/lib/http-error';

const MAX_TOKEN_CHARS = 2048;

export const readBearerToken = (req: Request): string => {
  const [scheme, token, ...extra] = (req.headers.get('authorization') ?? '').split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token || extra.length > 0 || token.length > MAX_TOKEN_CHARS) {
    throw new HttpError(401, 'Missing bearer token', { 'WWW-Authenticate': 'Bearer' });
  }
  return token;
};
