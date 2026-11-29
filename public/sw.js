const VERSION = 'v2';
const SHELL_CACHE = `mailflow-shell-${VERSION}`;
const STATIC_CACHE = `mailflow-static-${VERSION}`;
const APP_URL = '/app';
const SHELL_PAGES = ['/', APP_URL];
const SHELL_ASSETS = [...SHELL_PAGES, '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];
const STATIC_PREFIX = '/_next/static/';
const MAX_STATIC_ENTRIES = 250;
const CURRENT_CACHES = new Set([SHELL_CACHE, STATIC_CACHE]);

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
      .then(() => self.clients.claim())
  );
});

const trimCache = async (cache) => {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_STATIC_ENTRIES)).map((key) => cache.delete(key)));
};

const isShellPage = (url) => SHELL_PAGES.includes(url.pathname) && !url.search;

const networkFirstShell = async (request) => {
  const url = new URL(request.url);
  try {
    const response = await fetch(request);
    if (response.ok && isShellPage(url)) {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(url.pathname, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(url.pathname)) ?? (await caches.match(APP_URL)) ?? Response.error();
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
