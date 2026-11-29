import { z } from 'zod';
import { registerAccountCleanup } from '@/lib/account-data';
import { belongsTo, openIdb } from '@/lib/idb';
import { ruleSchema, type Rule } from './schema';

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

const db = openIdb(
  'mailflow-rules',
  1,
  Object.values(STORES).map((store) => ({ ...store, indexes: store.keyPath === ACCOUNT_INDEX ? [] : [ACCOUNT_INDEX] }))
);

const listByAccount = <T>(store: StoreName, account: string): Promise<T[]> =>
  db.read<T[]>(store, (objectStore) => objectStore.index(ACCOUNT_INDEX).getAll(account));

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

export const saveRule = (rule: StoredRule): Promise<void> => db.write(STORES.rules.name, (store) => store.put(rule));

export const deleteRule = (id: string): Promise<void> => db.write(STORES.rules.name, (store) => store.delete(id));

export const listLedger = (account: string): Promise<LedgerEntry[]> => listByAccount<LedgerEntry>(STORES.ledger.name, account);

export const addLedger = (entries: LedgerEntry[]): Promise<void> =>
  db.write(STORES.ledger.name, (store) => entries.forEach((entry) => store.put(entry)));

export const deleteLedger = (keys: string[]): Promise<void> =>
  db.write(STORES.ledger.name, (store) => keys.forEach((key) => store.delete(key)));

export const listHistory = async (account: string): Promise<HistoryEntry[]> =>
  (await listByAccount<HistoryEntry>(STORES.history.name, account)).sort((a, b) => b.at - a.at);

export const putHistory = (entries: HistoryEntry[]): Promise<void> =>
  db.write(STORES.history.name, (store) => entries.forEach((entry) => store.put(entry)));

export const deleteHistory = (ids: string[]): Promise<void> =>
  db.write(STORES.history.name, (store) => ids.forEach((id) => store.delete(id)));

export const loadSettings = async (account: string): Promise<RuleSettings> => {
  const stored = await db.read<RuleSettings | undefined>(STORES.settings.name, (store) => store.get(account));
  return stored ?? { account, autoDraft: false, autoDraftEnabledAt: null };
};

export const saveSettings = (settings: RuleSettings): Promise<void> =>
  db.write(STORES.settings.name, (store) => store.put(settings));

registerAccountCleanup(async (account) => {
  await Promise.all(Object.values(STORES).map(({ name }) => db.deleteWhere(name, belongsTo(account))));
});
