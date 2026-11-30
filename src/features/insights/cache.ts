import { registerAccountCleanup } from '@/lib/account-data';
import { openIdb } from '@/lib/idb';
import { demoScopedKey } from '@/features/demo/is-demo';
import { snapshotSchema } from './schemas';
import type { InsightsSnapshot } from './types';

const STORE = 'snapshots';
const db = openIdb(demoScopedKey('mailflow-insights'), 1, [{ name: STORE, keyPath: 'account' }]);
export const SNAPSHOT_VERSION = 1;

export const readSnapshot = async (account: string): Promise<InsightsSnapshot | null> => {
  const stored = await db.read<unknown>(STORE, (store) => store.get(account));
  const parsed = snapshotSchema.safeParse(stored);
  return parsed.success && parsed.data.version === SNAPSHOT_VERSION ? parsed.data : null;
};

export const writeSnapshot = (snapshot: InsightsSnapshot): Promise<void> =>
  db.write(STORE, (store) => store.put(snapshot));

registerAccountCleanup((account) => db.write(STORE, (store) => store.delete(account)));
