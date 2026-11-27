import { z } from 'zod';
import { ruleSchema, type Rule } from './schema';

const DB_NAME = 'mailflow-rules';
const DB_VERSION = 1;
const ACCOUNT_INDEX = 'account';

const STORES = {
  rules: { name: 'rules', keyPath: 'id' },
  ledger: { name: 'ledger', keyPath: 'key' },
  history: { name: 'history', keyPath: 'id' },
  settings: { name: 'settings', keyPath: 'account' },
} as const;

type StoreName = (typeof STORES)[keyof typeof STORES]['name'];

export type StoredRule = {
  id: string;
  account: string;
  text: string;
  rule: Rule;
  enabled: boolean;
  enabledAt: number | null;
  createdAt: number;
};

export type LedgerEntry = { key: string; account: string; ruleId: string; messageId: string; sentAt: number; at: number };

export type HistoryEntry = {
  id: string;
  account: string;
  at: number;
  messageId: string;
  subject: string;
  from: string;
  ruleNames: string[];
  added: string[];
  removed: string[];
  addedNames: string[];
  snoozedUntil: number | null;
  draftId: string | null;
  error: string | null;
  undoneAt: number | null;
};

export type RuleSettings = { account: string; autoDraft: boolean; autoDraftEnabledAt: number | null };

const storedRuleSchema = z.object({
  id: z.string(),
  account: z.string(),
  text: z.string(),
  rule: ruleSchema,
  enabled: z.boolean(),
  enabledAt: z.number().nullable(),
  createdAt: z.number(),
});

let dbPromise: Promise<IDBDatabase> | null = null;

const openDb = (): Promise<IDBDatabase> => {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      for (const { name, keyPath } of Object.values(STORES)) {
        const store = request.result.createObjectStore(name, { keyPath });
        if (keyPath !== ACCOUNT_INDEX) store.createIndex(ACCOUNT_INDEX, ACCOUNT_INDEX);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
};

const settle = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const write = async (store: StoreName, action: (objectStore: IDBObjectStore) => void): Promise<void> => {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(store, 'readwrite');
    action(transaction.objectStore(store));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
};

const listByAccount = async <T>(store: StoreName, account: string): Promise<T[]> => {
  const db = await openDb();
  return settle<T[]>(db.transaction(store, 'readonly').objectStore(store).index(ACCOUNT_INDEX).getAll(account));
};

export const ledgerKey = (account: string, ruleId: string, messageId: string): string =>
  JSON.stringify([account, ruleId, messageId]);

export const listRules = async (account: string): Promise<StoredRule[]> => {
  const records = await listByAccount<unknown>(STORES.rules.name, account);
  const rules: StoredRule[] = [];
  for (const record of records) {
    const parsed = storedRuleSchema.safeParse(record);
    if (parsed.success) rules.push(parsed.data);
  }
  return rules.sort((a, b) => a.createdAt - b.createdAt);
};

export const saveRule = (rule: StoredRule): Promise<void> => write(STORES.rules.name, (store) => store.put(rule));

export const deleteRule = (id: string): Promise<void> => write(STORES.rules.name, (store) => store.delete(id));

export const listLedger = (account: string): Promise<LedgerEntry[]> => listByAccount<LedgerEntry>(STORES.ledger.name, account);

export const addLedger = (entries: LedgerEntry[]): Promise<void> =>
  write(STORES.ledger.name, (store) => entries.forEach((entry) => store.put(entry)));

export const deleteLedger = (keys: string[]): Promise<void> =>
  write(STORES.ledger.name, (store) => keys.forEach((key) => store.delete(key)));

export const listHistory = async (account: string): Promise<HistoryEntry[]> =>
  (await listByAccount<HistoryEntry>(STORES.history.name, account)).sort((a, b) => b.at - a.at);

export const putHistory = (entries: HistoryEntry[]): Promise<void> =>
  write(STORES.history.name, (store) => entries.forEach((entry) => store.put(entry)));

export const deleteHistory = (ids: string[]): Promise<void> =>
  write(STORES.history.name, (store) => ids.forEach((id) => store.delete(id)));

export const loadSettings = async (account: string): Promise<RuleSettings> => {
  const db = await openDb();
  const stored = await settle<RuleSettings | undefined>(
    db.transaction(STORES.settings.name, 'readonly').objectStore(STORES.settings.name).get(account)
  );
  return stored ?? { account, autoDraft: false, autoDraftEnabledAt: null };
};

export const saveSettings = (settings: RuleSettings): Promise<void> =>
  write(STORES.settings.name, (store) => store.put(settings));
