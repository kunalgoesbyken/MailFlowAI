import { isDemoMode } from '@/features/demo/is-demo';

let requested = false;

export const requestPersistentStorage = async (): Promise<void> => {
  if (requested || isDemoMode() || typeof navigator === 'undefined' || !navigator.storage?.persist) return;
  requested = true;
  try {
    await navigator.storage.persist();
  } catch (error) {
    console.warn('Could not ask the browser to keep saved data', error);
  }
};
