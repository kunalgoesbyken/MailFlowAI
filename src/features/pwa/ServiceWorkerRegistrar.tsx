'use client';

import { useEffect } from 'react';
import { SERVICE_WORKER_URL, STATIC_ASSET_PREFIX, WARM_CACHE_MESSAGE } from './app-meta';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const isStaticAsset = (href: string): boolean => {
  const url = new URL(href, window.location.href);
  return url.origin === window.location.origin && url.pathname.startsWith(STATIC_ASSET_PREFIX);
};

const loadedStaticAssets = (): string[] => {
  const loaded = performance.getEntriesByType('resource').map((entry) => entry.name);
  const loading = Array.from(document.querySelectorAll<HTMLScriptElement>('script[src]'), (script) => script.src);
  const linked = Array.from(document.querySelectorAll<HTMLLinkElement>('link[href]'), (link) => link.href);
  return [...new Set([...loaded, ...loading, ...linked])].filter(isStaticAsset);
};

const warmCache = (registration: ServiceWorkerRegistration): void => {
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  worker?.postMessage({ type: WARM_CACHE_MESSAGE, urls: loadedStaticAssets() });
};

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!IS_PRODUCTION || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register(SERVICE_WORKER_URL)
      .then(warmCache)
      .catch((error) => {
        console.warn('Service worker registration failed', error);
      });
  }, []);

  return null;
}
