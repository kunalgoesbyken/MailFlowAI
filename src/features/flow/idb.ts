import type { z } from 'zod';
import { demoScopedKey, isDemoMode } from '@/features/demo/is-demo';
import { registerAccountCleanup } from '@/lib/account-data';
import { belongsTo, openIdb } from '@/lib/idb';
import { notifyLocalChange } from '@/features/sync/changes';

export const STORES = {
  snoozed: { name: 'snoozed', keyPath: 'id' },
  reminders: { name: 'reminders', keyPath: 'threadId' },
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES]['name'];

const db = openIdb(demoScopedKey('mailflow-flow'), 1, Object.values(STORES));

type MemoryStores = Map<StoreName, Map<string, unknown>>;

let memoryPromise: Promise<MemoryStores> | null = null;

const openMemory = (): Promise<MemoryStores> => {
  memoryPromise ??= import('@/features/demo/demo-records').then(({ demoRecords }) => {
    const seeds = demoRecords(Date.now());
    return new Map(
      Object.values(STORES).map(({ name, keyPath }) => [
        name,
        new Map((seeds[name] ?? []).map((record) => [String(record[keyPath]), record])),
      ])
    );
  });
  return memoryPromise;
};

const memoryStore = async (store: StoreName): Promise<Map<string, unknown>> =>
  (await openMemory()).get(store) ?? new Map();

const readAll = async (store: StoreName): Promise<unknown[]> =>
  isDemoMode() ? [...(await memoryStore(store)).values()] : db.read<unknown[]>(store, (s) => s.getAll());

export const idbGetAll = async <T>(store: StoreName, schema: z.ZodType<T>): Promise<T[]> =>
  (await readAll(store)).flatMap((record) => {
    const parsed = schema.safeParse(record);
    return parsed.success ? [parsed.data] : [];
  });

export const idbPut = async <T extends object>(store: StoreName, value: T): Promise<void> => {
  if (isDemoMode()) (await memoryStore(store)).set(String((value as Record<string, unknown>)[STORES[store].keyPath]), value);
  else await db.write(store, (s) => s.put(value));
  notifyLocalChange();
};

export const idbDelete = async (store: StoreName, key: string): Promise<void> => {
  if (isDemoMode()) (await memoryStore(store)).delete(key);
  else await db.write(store, (s) => s.delete(key));
  notifyLocalChange();
};

registerAccountCleanup(async (account) => {
  await Promise.all(Object.values(STORES).map(({ name }) => db.deleteWhere(name, belongsTo(account))));
});
