import { z } from 'zod';
import { STORES, idbDelete, idbGetAll, idbPut } from './idb';

export const snoozedRecordSchema = z.object({
  id: z.string(),
  account: z.string(),
  threadId: z.string(),
  subject: z.string(),
  from: z.string(),
  wakeAt: z.number(),
});

export type SnoozedRecord = z.infer<typeof snoozedRecordSchema>;

export const listSnoozed = async (account: string): Promise<SnoozedRecord[]> => {
  const records = await idbGetAll(STORES.snoozed.name, snoozedRecordSchema);
  return records.filter((record) => record.account === account).sort((a, b) => a.wakeAt - b.wakeAt);
};

export const saveSnoozed = (record: SnoozedRecord): Promise<void> => idbPut(STORES.snoozed.name, record);

export const removeSnoozed = (id: string): Promise<void> => idbDelete(STORES.snoozed.name, id);

export const replaceSnoozed = async (account: string, records: SnoozedRecord[]): Promise<void> => {
  for (const { id } of await listSnoozed(account)) await removeSnoozed(id);
  for (const record of records) await saveSnoozed(record);
};
