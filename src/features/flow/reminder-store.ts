import { z } from 'zod';
import { STORES, idbDelete, idbGetAll, idbPut } from './idb';

export const reminderSchema = z.object({
  threadId: z.string(),
  account: z.string(),
  to: z.string(),
  subject: z.string(),
  sentAt: z.number(),
  remindAt: z.number(),
  notifiedAt: z.number().optional(),
});

export type Reminder = z.infer<typeof reminderSchema>;

export const listReminders = async (account: string): Promise<Reminder[]> => {
  const reminders = await idbGetAll(STORES.reminders.name, reminderSchema);
  return reminders.filter((reminder) => reminder.account === account).sort((a, b) => a.remindAt - b.remindAt);
};

export const saveReminder = (reminder: Reminder): Promise<void> => idbPut(STORES.reminders.name, reminder);

export const removeReminder = (threadId: string): Promise<void> => idbDelete(STORES.reminders.name, threadId);

export const replaceReminders = async (account: string, reminders: Reminder[]): Promise<void> => {
  for (const { threadId } of await listReminders(account)) await removeReminder(threadId);
  for (const reminder of reminders) await saveReminder(reminder);
};
