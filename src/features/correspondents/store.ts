import { z } from 'zod';
import { registerAccountCleanup } from '@/lib/account-data';
import { belongsTo, openIdb } from '@/lib/idb';
import { demoScopedKey } from '@/features/demo/is-demo';

const ACCOUNT_INDEX = 'account';
const STORE = 'known';

const recordSchema = z.object({
  key: z.string(),
  account: z.string(),
  address: z.string(),
  written: z.boolean(),
  at: z.number(),
});

export type CorrespondentRecord = z.infer<typeof recordSchema>;

const db = openIdb(demoScopedKey('mailflow-correspondents'), 1, [{ name: STORE, keyPath: 'key', indexes: [ACCOUNT_INDEX] }]);

export const correspondentKey = (account: string, address: string): string => JSON.stringify([account, address]);

export const listCorrespondents = async (account: string): Promise<Map<string, CorrespondentRecord>> => {
  const records = await db.read<unknown[]>(STORE, (store) => store.index(ACCOUNT_INDEX).getAll(account));
  const known = new Map<string, CorrespondentRecord>();
  for (const record of records) {
    const parsed = recordSchema.safeParse(record);
    if (parsed.success) known.set(parsed.data.address, parsed.data);
  }
  return known;
};

export const saveCorrespondents = (records: CorrespondentRecord[]): Promise<void> =>
  db.write(STORE, (store) => records.forEach((record) => store.put(record)));

registerAccountCleanup((account) => db.deleteWhere(STORE, belongsTo(account)));
