import type { z } from 'zod';

type StorageArea = 'localStorage' | 'sessionStorage';

type SafeStorage = {
  get: (key: string) => string | null;
  set: (key: string, value: string) => boolean;
  remove: (key: string) => void;
  keys: () => string[];
  removeWhere: (matches: (key: string) => boolean) => void;
  readJson: <T>(key: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>) => T | null;
  writeJson: (key: string, value: unknown) => boolean;
};

const createSafeStorage = (area: StorageArea): SafeStorage => {
  const attempt = <T>(run: (storage: Storage) => T, fallback: T): T => {
    try {
      return run(window[area]);
    } catch {
      return fallback;
    }
  };

  const get: SafeStorage['get'] = (key) => attempt((storage) => storage.getItem(key), null);

  const set: SafeStorage['set'] = (key, value) =>
    attempt((storage) => {
      storage.setItem(key, value);
      return true;
    }, false);

  const remove: SafeStorage['remove'] = (key) => attempt((storage) => storage.removeItem(key), undefined);

  const keys: SafeStorage['keys'] = () => attempt((storage) => Object.keys(storage), []);

  return {
    get,
    set,
    remove,
    keys,
    removeWhere: (matches) => keys().filter(matches).forEach(remove),
    readJson: (key, schema) => {
      const raw = get(key);
      if (raw === null) return null;
      try {
        const parsed = schema.safeParse(JSON.parse(raw));
        return parsed.success ? parsed.data : null;
      } catch {
        return null;
      }
    },
    writeJson: (key, value) => set(key, JSON.stringify(value)),
  };
};

export const local = createSafeStorage('localStorage');

export const session = createSafeStorage('sessionStorage');
