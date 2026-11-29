import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import type { GmailService } from '@/services/gmail';
import { getAccount, requireAccount } from './account';
import { getMailService } from './mail-service';
import { listSnoozed, removeSnoozed, saveSnoozed, type SnoozedRecord } from './snooze-store';

export const SNOOZE_LABEL = 'MailFlow/Snoozed';

const NOT_FOUND_STATUS = 404;

let wakeInFlight: Promise<number> | null = null;

const dropFromInbox = (emailId: string) => {
  const { emails, setEmails } = useAppStore.getState();
  setEmails('inbox', emails.inbox.filter((email) => email.id !== emailId));
};

const addToInbox = (email: Email) => {
  const { emails, setEmails } = useAppStore.getState();
  setEmails('inbox', [email, ...emails.inbox.filter((existing) => existing.id !== email.id)]);
};

export const snoozeEmail = async (email: Email, wakeAt: Date): Promise<SnoozedRecord> => {
  const record: SnoozedRecord = {
    id: email.id,
    account: requireAccount(),
    threadId: email.threadId,
    subject: email.subject,
    from: email.from.name || email.from.email,
    wakeAt: wakeAt.getTime(),
  };
  const gmail = await getMailService();

  await saveSnoozed(record);

  try {
    const labelId = await gmail.ensureLabel(SNOOZE_LABEL);
    await gmail.modifyMessage(email.id, [labelId], ['INBOX']);
  } catch (error) {
    await removeSnoozed(email.id).catch(() => undefined);
    throw error;
  }

  dropFromInbox(email.id);
  return record;
};

const returnToInbox = async (gmail: GmailService, record: SnoozedRecord, markUnread: boolean): Promise<void> => {
  const labelId = await gmail.ensureLabel(SNOOZE_LABEL);
  await gmail.modifyMessage(record.id, markUnread ? ['INBOX', 'UNREAD'] : ['INBOX'], [labelId]);
  await removeSnoozed(record.id);

  const restored = await gmail.getMessage(record.id).then(gmail.parseMessage, () => null);
  if (restored) addToInbox(restored);
};

export const unsnoozeNow = async (record: SnoozedRecord): Promise<void> => {
  await returnToInbox(await getMailService(), record, false);
};

const isMissingMessage = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'status' in error && error.status === NOT_FOUND_STATUS;

const wakeDue = async (): Promise<number> => {
  const account = getAccount();
  if (!account) return 0;

  const now = Date.now();
  const due = (await listSnoozed(account)).filter((record) => record.wakeAt <= now);
  if (due.length === 0) return 0;

  const gmail = await getMailService();
  let woken = 0;
  for (const record of due) {
    try {
      await returnToInbox(gmail, record, true);
      woken += 1;
    } catch (error) {
      if (isMissingMessage(error)) await removeSnoozed(record.id);
      else console.error('Failed to wake snoozed email', error);
    }
  }
  return woken;
};

export const wakeDueSnoozed = (): Promise<number> => {
  wakeInFlight ??= wakeDue().finally(() => {
    wakeInFlight = null;
  });
  return wakeInFlight;
};
