'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';
import {
  SERVICE_WORKER_URL,
  STATIC_ASSET_PREFIX,
  UPDATE_READY_ACTION,
  UPDATE_READY_MESSAGE,
  UPDATE_READY_TOAST_MS,
  WARM_CACHE_MESSAGE,
} from './app-meta';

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

const warmCache = (worker: ServiceWorker | null | undefined): void => {
  worker?.postMessage({ type: WARM_CACHE_MESSAGE, urls: loadedStaticAssets() });
};

const announceUpdate = (): void => {
  toast(UPDATE_READY_MESSAGE, {
    duration: UPDATE_READY_TOAST_MS,
    action: { label: UPDATE_READY_ACTION, onClick: () => window.location.reload() },
  });
};

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!IS_PRODUCTION || !('serviceWorker' in navigator)) return;
    const { serviceWorker } = navigator;
    const wasControlled = Boolean(serviceWorker.controller);
    let registration: ServiceWorkerRegistration | undefined;

    const checkForUpdate = (): void => {
      if (document.visibilityState === 'visible') registration?.update().catch(() => undefined);
    };
    const onControllerChange = (): void => {
      if (wasControlled) announceUpdate();
      warmCache(serviceWorker.controller);
    };

    serviceWorker
      .register(SERVICE_WORKER_URL, { updateViaCache: 'none' })
      .then((registered) => {
        registration = registered;
        warmCache(registered.installing ?? registered.waiting ?? registered.active);
      })
      .catch((error) => {
        console.warn('Service worker registration failed', error);
      });

    serviceWorker.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', checkForUpdate);
    return () => {
      serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', checkForUpdate);
    };
  }, []);

  return null;
}
