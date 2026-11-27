import { STORES, idbDelete, idbGetAll, idbPut } from './idb';

export type Reminder = {
  threadId: string;
  account: string;
  to: string;
  subject: string;
  sentAt: number;
  remindAt: number;
  notifiedAt?: number;
};

export const listReminders = async (account: string): Promise<Reminder[]> => {
  const reminders = await idbGetAll<Reminder>(STORES.reminders.name);
  return reminders.filter((reminder) => reminder.account === account).sort((a, b) => a.remindAt - b.remindAt);
};

export const saveReminder = (reminder: Reminder): Promise<void> => idbPut(STORES.reminders.name, reminder);

export const removeReminder = (threadId: string): Promise<void> => idbDelete(STORES.reminders.name, threadId);
