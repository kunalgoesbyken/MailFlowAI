const VERSION = 'v3';
const SHELL_CACHE = `mailflow-shell-${VERSION}`;
const STATIC_CACHE = `mailflow-static-${VERSION}`;
const APP_URL = '/app';
const SHELL_PAGES = ['/', APP_URL];
const SHELL_ASSETS = [...SHELL_PAGES, '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];
const STATIC_PREFIX = '/_next/static/';
const MAX_STATIC_ENTRIES = 250;
const NAVIGATION_TIMEOUT_MS = 4000;
const CURRENT_CACHES = new Set([SHELL_CACHE, STATIC_CACHE]);
const WARM_CACHE_MESSAGE = 'warm-static-cache';

let warmup = Promise.resolve();

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !CURRENT_CACHES.has(key)).map((key) => caches.delete(key))))
      .then(() => warmup)
      .then(() => self.clients.claim())
  );
});

const trimCache = async (cache) => {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_STATIC_ENTRIES)).map((key) => cache.delete(key)));
};

const isStaticAsset = (value) => {
  if (typeof value !== 'string' || !URL.canParse(value, self.location.origin)) return false;
  const url = new URL(value, self.location.origin);
  return url.origin === self.location.origin && url.pathname.startsWith(STATIC_PREFIX);
};

const cacheIfMissing = async (cache, url) => {
  if (await cache.match(url)) return;
  await cache.add(url).catch(() => undefined);
};

const warmStaticCache = async (urls) => {
  const cache = await caches.open(STATIC_CACHE);
  await Promise.all(urls.map((url) => cacheIfMissing(cache, url)));
  await trimCache(cache);
};

self.addEventListener('message', (event) => {
  const { type, urls } = event.data ?? {};
  if (type !== WARM_CACHE_MESSAGE || !Array.isArray(urls)) return;
  warmup = warmStaticCache(urls.filter(isStaticAsset)).catch(() => undefined);
  event.waitUntil(warmup);
});

const isShellPage = (url) => SHELL_PAGES.includes(url.pathname) && !url.search;

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

const cachedShell = async (url) => (await caches.match(url.pathname)) ?? (await caches.match(APP_URL));

const networkFirstShell = async (request) => {
  const url = new URL(request.url);
  const cached = await cachedShell(url);
  const canFallBackEarly = Boolean(cached) && SHELL_PAGES.includes(url.pathname);
  try {
    const pending = fetch(request);
    const response = await (canFallBackEarly ? withTimeout(pending, NAVIGATION_TIMEOUT_MS) : pending);
    if (response.ok && isShellPage(url)) {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(url.pathname, response.clone());
    }
    return response;
  } catch {
    return cached ?? Response.error();
  }
};

const cacheFirstStatic = async (request) => {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(STATIC_CACHE);
    await cache.put(request, response.clone());
    await trimCache(cache);
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstShell(request));
  } else if (url.pathname.startsWith(STATIC_PREFIX)) {
    event.respondWith(cacheFirstStatic(request));
  } else if (SHELL_ASSETS.includes(url.pathname) && !SHELL_PAGES.includes(url.pathname)) {
    event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
  }
});
