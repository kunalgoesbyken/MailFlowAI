import type { Email } from '@/types/email';

const DB_NAME = 'mailflow-offline';
const DB_VERSION = 1;
const STORE = 'inbox';
const KEY_PATH = 'account';

export const INBOX_CACHE_LIMIT = 100;
const MAX_BODY_CHARS = 200_000;

type CachedInbox = {
  account: string;
  savedAt: number;
  emails: Email[];
};

let dbPromise: Promise<IDBDatabase> | null = null;

const openDb = (): Promise<IDBDatabase> => {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: KEY_PATH });
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
};

const requestToPromise = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const toCacheable = (email: Email): Email => ({
  ...email,
  body: email.body.slice(0, MAX_BODY_CHARS),
  htmlBody: email.htmlBody && email.htmlBody.length <= MAX_BODY_CHARS ? email.htmlBody : undefined,
});

const newestFirst = (a: Email, b: Email): number => new Date(b.date).getTime() - new Date(a.date).getTime();

export const readCachedInbox = async (account: string): Promise<Email[]> => {
  const db = await openDb();
  const record = await requestToPromise<CachedInbox | undefined>(db.transaction(STORE, 'readonly').objectStore(STORE).get(account));
  return record?.emails ?? [];
};

export const writeCachedInbox = async (account: string, emails: Email[]): Promise<void> => {
  const db = await openDb();
  const record: CachedInbox = {
    account,
    savedAt: Date.now(),
    emails: [...emails].sort(newestFirst).slice(0, INBOX_CACHE_LIMIT).map(toCacheable),
  };
  await requestToPromise(db.transaction(STORE, 'readwrite').objectStore(STORE).put(record));
};

export const clearInboxCache = async (): Promise<void> => {
  if (typeof indexedDB === 'undefined') return;
  const db = await dbPromise?.catch(() => null);
  db?.close();
  dbPromise = null;
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
};
