import { UserFacingError } from '@/lib/errors';

const MAX_URL_LENGTH = 2048;
const NOT_ALLOWED = 'This unsubscribe link is not allowed';
const DIGITS_ONLY = /^\d+$/;

const BLOCKED_SUFFIXES = [
  'localhost',
  'local',
  'localdomain',
  'internal',
  'intranet',
  'lan',
  'home',
  'home.arpa',
  'corp',
  'test',
  'invalid',
  'example',
  'onion',
];

const refuse = (): UserFacingError => new UserFacingError(NOT_ALLOWED);

const withoutTrailingDot = (host: string): string => (host.endsWith('.') ? host.slice(0, -1) : host);

const isPublicHost = (host: string): boolean => {
  if (host.startsWith('[') || !host.includes('.')) return false;
  if (DIGITS_ONLY.test(host.slice(host.lastIndexOf('.') + 1))) return false;
  return !BLOCKED_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
};

export const parseSafeUnsubscribeUrl = (raw: string): URL => {
  if (raw.length === 0 || raw.length > MAX_URL_LENGTH) throw refuse();

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw refuse();
  }

  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw refuse();
  if (!isPublicHost(withoutTrailingDot(url.hostname))) throw refuse();
  return url;
};
