'use client';

import { useEffect } from 'react';
import { SERVICE_WORKER_URL } from './app-meta';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!IS_PRODUCTION || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register(SERVICE_WORKER_URL).catch((error) => {
      console.warn('Service worker registration failed', error);
    });
  }, []);

  return null;
}
