import { addLocalDays } from '@/lib/local-date';
import { replySubject } from '@/lib/subject';
import { getAccount, requireAccount } from './account';
import { getMailProvider } from './mail-service';
import { getThreadStatus, type ThreadStatus } from './thread-status';
import { listReminders, removeReminder, saveReminder, type Reminder } from './reminder-store';

export const REMINDER_DAY_OPTIONS = [1, 2, 3, 5, 7, 14];

export type WaitingEntry = {
  reminder: Reminder;
  status: Exclude<ThreadStatus, 'replied'>;
};

export const trackReply = async (input: { threadId: string; to: string; subject: string; afterDays: number }): Promise<void> => {
  const sentAt = Date.now();
  await saveReminder({
    threadId: input.threadId,
    account: requireAccount(),
    to: input.to,
    subject: input.subject,
    sentAt,
    remindAt: addLocalDays(sentAt, input.afterDays).getTime(),
  });
};

export const stopWaiting = (threadId: string): Promise<void> => removeReminder(threadId);

const checkReminders = async (account: string, reminders: Reminder[]): Promise<WaitingEntry[]> => {
  if (reminders.length === 0) return [];

  const { reader } = await getMailProvider();
  const entries = await Promise.all(
    reminders.map(async (reminder): Promise<WaitingEntry | null> => {
      const status = await reader.thread(reminder.threadId).then(
        (thread) => getThreadStatus(thread, account, reminder.sentAt),
        (): ThreadStatus => 'unknown'
      );
      if (status !== 'replied') return { reminder, status };
      await removeReminder(reminder.threadId);
      return null;
    })
  );
  return entries.filter((entry): entry is WaitingEntry => entry !== null);
};

export const loadWaiting = async (): Promise<WaitingEntry[]> => {
  const account = requireAccount();
  return checkReminders(account, await listReminders(account));
};

export const countDueReminders = async (): Promise<number> => {
  const account = getAccount();
  if (!account) return 0;
  const now = Date.now();
  return (await listReminders(account)).filter((reminder) => reminder.remindAt <= now).length;
};

export const notifyDueReminders = async (): Promise<number> => {
  const account = getAccount();
  if (!account) return 0;

  const now = Date.now();
  const fresh = (await listReminders(account)).filter((reminder) => reminder.remindAt <= now && !reminder.notifiedAt);
  const waiting = (await checkReminders(account, fresh)).filter((entry) => entry.status === 'waiting');
  await Promise.all(waiting.map(({ reminder }) => saveReminder({ ...reminder, notifiedAt: now })));
  return waiting.length;
};

export const buildNudgeDraft = (reminder: Pick<Reminder, 'to' | 'subject'>): { to: string; subject: string; body: string } => ({
  to: reminder.to,
  subject: replySubject(reminder.subject),
  body: 'Hi,\n\nJust following up on my last message. Do you have an update?\n\nThanks',
});
