import { z } from 'zod';
import { registerAccountCleanup } from '@/lib/account-data';
import { belongsTo, openIdb } from '@/lib/idb';
import { demoScopedKey } from '@/features/demo/is-demo';
import { ruleSchema } from './schema';

const ACCOUNT_INDEX = 'account';

const STORES = {
  rules: { name: 'rules', keyPath: 'id' },
  ledger: { name: 'ledger', keyPath: 'key' },
  history: { name: 'history', keyPath: 'id' },
  settings: { name: 'settings', keyPath: 'account' },
} as const;

type StoreName = (typeof STORES)[keyof typeof STORES]['name'];

const storedRuleSchema = z.object({
  id: z.string(),
  account: z.string(),
  text: z.string(),
  rule: ruleSchema,
  enabled: z.boolean(),
  enabledAt: z.number().nullable(),
  createdAt: z.number(),
});

const ledgerEntrySchema = z.object({
  key: z.string(),
  account: z.string(),
  ruleId: z.string(),
  messageId: z.string(),
  sentAt: z.number(),
  at: z.number(),
});

const historyEntrySchema = z.object({
  id: z.string(),
  account: z.string(),
  at: z.number(),
  messageId: z.string(),
  subject: z.string(),
  from: z.string(),
  ruleNames: z.array(z.string()),
  added: z.array(z.string()),
  removed: z.array(z.string()),
  addedNames: z.array(z.string()),
  snoozedUntil: z.number().nullable(),
  draftId: z.string().nullable(),
  error: z.string().nullable(),
  undoneAt: z.number().nullable(),
});

const ruleSettingsSchema = z.object({
  account: z.string(),
  autoDraft: z.boolean(),
  autoDraftEnabledAt: z.number().nullable(),
});

export type StoredRule = z.infer<typeof storedRuleSchema>;
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;
export type HistoryEntry = z.infer<typeof historyEntrySchema>;
export type RuleSettings = z.infer<typeof ruleSettingsSchema>;

const db = openIdb(
  demoScopedKey('mailflow-rules'),
  1,
  Object.values(STORES).map((store) => ({ ...store, indexes: store.keyPath === ACCOUNT_INDEX ? [] : [ACCOUNT_INDEX] }))
);

const listByAccount = async <T>(store: StoreName, schema: z.ZodType<T>, account: string): Promise<T[]> => {
  const records = await db.read<unknown[]>(store, (objectStore) => objectStore.index(ACCOUNT_INDEX).getAll(account));
  return records.flatMap((record) => {
    const parsed = schema.safeParse(record);
    return parsed.success ? [parsed.data] : [];
  });
};

export const ledgerKey = (account: string, ruleId: string, messageId: string): string =>
  JSON.stringify([account, ruleId, messageId]);

export const listRules = async (account: string): Promise<StoredRule[]> =>
  (await listByAccount(STORES.rules.name, storedRuleSchema, account)).sort((a, b) => a.createdAt - b.createdAt);

export const saveRule = (rule: StoredRule): Promise<void> => db.write(STORES.rules.name, (store) => store.put(rule));

export const deleteRule = (id: string): Promise<void> => db.write(STORES.rules.name, (store) => store.delete(id));

export const listLedger = (account: string): Promise<LedgerEntry[]> => listByAccount(STORES.ledger.name, ledgerEntrySchema, account);

export const addLedger = (entries: LedgerEntry[]): Promise<void> =>
  db.write(STORES.ledger.name, (store) => entries.forEach((entry) => store.put(entry)));

export const deleteLedger = (keys: string[]): Promise<void> =>
  db.write(STORES.ledger.name, (store) => keys.forEach((key) => store.delete(key)));

export const listHistory = async (account: string): Promise<HistoryEntry[]> =>
  (await listByAccount(STORES.history.name, historyEntrySchema, account)).sort((a, b) => b.at - a.at);

export const putHistory = (entries: HistoryEntry[]): Promise<void> =>
  db.write(STORES.history.name, (store) => entries.forEach((entry) => store.put(entry)));

export const deleteHistory = (ids: string[]): Promise<void> =>
  db.write(STORES.history.name, (store) => ids.forEach((id) => store.delete(id)));

export const loadSettings = async (account: string): Promise<RuleSettings> => {
  const parsed = ruleSettingsSchema.safeParse(await db.read<unknown>(STORES.settings.name, (store) => store.get(account)));
  return parsed.success ? parsed.data : { account, autoDraft: false, autoDraftEnabledAt: null };
};

export const saveSettings = (settings: RuleSettings): Promise<void> =>
  db.write(STORES.settings.name, (store) => store.put(settings));

registerAccountCleanup(async (account) => {
  await Promise.all(Object.values(STORES).map(({ name }) => db.deleteWhere(name, belongsTo(account))));
});
