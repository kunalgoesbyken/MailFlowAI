import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { BlockList, isIP } from 'node:net';
import { ONE_CLICK_VALUE } from '../unsubscribe';

export type SendOptions = {
  url: URL;
  address: string;
  method: 'POST' | 'GET';
  body?: string;
  timeoutMs: number;
};

export type SendResult = { status: number; location?: string };

export type PostDeps = {
  resolve: (hostname: string) => Promise<string[]>;
  send: (options: SendOptions) => Promise<SendResult>;
};

export type PostResult = { status: number; redirects: number };

export class UnsafeUrlError extends Error {}
export class UnreachableError extends Error {}

export const LIMITS = {
  maxUrlLength: 2048,
  maxRedirects: 3,
  hopTimeoutMs: 5000,
  totalTimeoutMs: 8000,
};

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const METHOD_RESET_STATUSES = new Set([301, 302, 303]);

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

const BLOCKED_V4: [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

const BLOCKED_V6: [string, number][] = [
  ['::', 96],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
];

const blocked = new BlockList();
for (const [network, prefix] of BLOCKED_V4) blocked.addSubnet(network, prefix, 'ipv4');
for (const [network, prefix] of BLOCKED_V6) blocked.addSubnet(network, prefix, 'ipv6');

export const isPublicAddress = (address: string): boolean => {
  const family = isIP(address);
  if (family === 0) return false;
  try {
    return !blocked.check(address, family === 4 ? 'ipv4' : 'ipv6');
  } catch {
    return false;
  }
};

const unsafe = (reason: string): UnsafeUrlError => new UnsafeUrlError(reason);

export const parsePublicUrl = (raw: unknown): URL => {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > LIMITS.maxUrlLength) {
    throw unsafe('Invalid URL');
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw unsafe('Invalid URL');
  }

  if (url.protocol !== 'https:') throw unsafe('Only https URLs are allowed');
  if (url.username || url.password) throw unsafe('Credentials in URL are not allowed');
  if (url.port) throw unsafe('Custom ports are not allowed');

  const host = url.hostname.endsWith('.') ? url.hostname.slice(0, -1) : url.hostname;
  if (host.startsWith('[') || isIP(host)) throw unsafe('IP addresses are not allowed');
  if (!host.includes('.')) throw unsafe('Hostname is not public');
  if (BLOCKED_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))) {
    throw unsafe('Hostname is not public');
  }

  return url;
};

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new UnreachableError('Timed out')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });

const resolvePublic = async (hostname: string, deps: PostDeps, ms: number): Promise<string[]> => {
  let addresses: string[];
  try {
    addresses = await withTimeout(deps.resolve(hostname), ms);
  } catch {
    throw new UnreachableError('DNS lookup failed');
  }

  if (addresses.length === 0) throw new UnreachableError('DNS lookup failed');
  if (!addresses.every(isPublicAddress)) throw unsafe('Host resolves to a non-public address');

  return [...addresses].sort((a, b) => isIP(a) - isIP(b));
};

export const postOneClick = async (rawUrl: unknown, deps: PostDeps): Promise<PostResult> => {
  const deadline = Date.now() + LIMITS.totalTimeoutMs;
  let url = parsePublicUrl(rawUrl);
  let method: SendOptions['method'] = 'POST';
  let body: string | undefined = ONE_CLICK_VALUE;

  for (let redirects = 0; redirects <= LIMITS.maxRedirects; redirects++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new UnreachableError('Timed out');

    const addresses = await resolvePublic(url.hostname, deps, remaining);
    const timeoutMs = Math.min(LIMITS.hopTimeoutMs, deadline - Date.now());

    let result: SendResult | undefined;
    for (const address of addresses) {
      try {
        result = await deps.send({ url, address, method, body, timeoutMs });
        break;
      } catch {
        continue;
      }
    }
    if (!result) throw new UnreachableError('Could not connect');

    if (!REDIRECT_STATUSES.has(result.status)) return { status: result.status, redirects };
    if (!result.location) throw new UnreachableError('Redirect without location');

    let next: URL;
    try {
      next = new URL(result.location, url);
    } catch {
      throw unsafe('Invalid redirect');
    }
    url = parsePublicUrl(next.toString());

    if (METHOD_RESET_STATUSES.has(result.status)) {
      method = 'GET';
      body = undefined;
    }
  }

  throw new UnreachableError('Too many redirects');
};

export const defaultDeps: PostDeps = {
  resolve: async (hostname) =>
    (await lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address),

  send: ({ url, address, method, body, timeoutMs }) =>
    new Promise<SendResult>((resolve, reject) => {
      const req = request(
        {
          host: address,
          servername: url.hostname,
          port: 443,
          method,
          path: `${url.pathname}${url.search}`,
          agent: false,
          timeout: timeoutMs,
          headers: {
            Host: url.host,
            'User-Agent': 'MailFlowAI-Unsubscribe',
            ...(body === undefined
              ? {}
              : {
                  'Content-Type': 'application/x-www-form-urlencoded',
                  'Content-Length': String(Buffer.byteLength(body)),
                }),
          },
        },
        (res) => {
          res.destroy();
          const location = res.headers.location;
          resolve({ status: res.statusCode ?? 0, location: typeof location === 'string' ? location : undefined });
        }
      );
      req.on('timeout', () => req.destroy(new Error('timeout')));
      req.on('error', reject);
      req.end(body);
    }),
};
