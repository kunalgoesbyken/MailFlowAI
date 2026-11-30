import { z } from 'zod';
import { registerAccountCleanup } from '@/lib/account-data';
import { local } from '@/lib/safe-storage';

const KEY_PREFIX = 'mailflow-sync';

const metaSchema = z.object({
  hash: z.string(),
  updatedAt: z.number(),
  remoteId: z.string(),
  syncedAt: z.number(),
  sentinel: z.boolean().default(false),
});

export type SyncMeta = z.infer<typeof metaSchema>;

const keyOf = (account: string): string => `${KEY_PREFIX}:${account}`;

export const readMeta = (account: string): SyncMeta | null => local.readJson(keyOf(account), metaSchema);

export const writeMeta = (account: string, meta: SyncMeta): void => {
  local.writeJson(keyOf(account), meta);
};

registerAccountCleanup((account) => local.remove(keyOf(account)));
