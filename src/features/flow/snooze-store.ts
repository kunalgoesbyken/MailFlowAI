import { STORES, idbDelete, idbGetAll, idbPut } from './idb';

export type SnoozedRecord = {
  id: string;
  account: string;
  threadId: string;
  subject: string;
  from: string;
  wakeAt: number;
};

export const listSnoozed = async (account: string): Promise<SnoozedRecord[]> => {
  const records = await idbGetAll<SnoozedRecord>(STORES.snoozed.name);
  return records.filter((record) => record.account === account).sort((a, b) => a.wakeAt - b.wakeAt);
};

export const saveSnoozed = (record: SnoozedRecord): Promise<void> => idbPut(STORES.snoozed.name, record);

export const removeSnoozed = (id: string): Promise<void> => idbDelete(STORES.snoozed.name, id);
