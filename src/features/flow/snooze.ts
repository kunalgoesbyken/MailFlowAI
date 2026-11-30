import { useAppStore } from '@/store';
import { withEmailFirst, withoutEmail } from '@/store/folder-pages';
import type { Email } from '@/types/email';
import { isMessageGone } from '@/lib/errors';
import { senderLabel } from '@/lib/sender';
import type { MailProvider } from '@/services/mail/ports';
import { sameLabelName } from '@/services/mail/label-name';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { getAccount, requireAccount } from './account';
import { getMailProvider } from './mail-service';
import { resolveModified } from '@/services/mail/modified-id';
import { listSnoozed, removeSnoozed, saveSnoozed, type SnoozedRecord } from './snooze-store';

export const SNOOZE_LABEL = 'MailFlow/Snoozed';

const UNSCHEDULED_LIMIT = 100;

export type UnscheduledSnooze = { id: string; subject: string; from: string };

let wakeInFlight: Promise<number> | null = null;

const dropFromInbox = (emailId: string) => {
  const { emails, setEmails } = useAppStore.getState();
  setEmails('inbox', withoutEmail(emails.inbox, emailId));
};

const addToInbox = (email: Email) => {
  const { emails, setEmails } = useAppStore.getState();
  setEmails('inbox', withEmailFirst(emails.inbox, email));
};

const messageGone = async (reader: MailProvider['reader'], id: string): Promise<boolean> => {
  try {
    await reader.get(id);
    return false;
  } catch (error) {
    if (isMessageGone(error)) return true;
    throw error;
  }
};

const relocateSnoozed = async (record: SnoozedRecord, id: string): Promise<SnoozedRecord> => {
  if (id === record.id) return record;
  const relocated = { ...record, id };
  await saveSnoozed(relocated);
  await removeSnoozed(record.id);
  return relocated;
};

export const snoozeEmail = async (email: Email, wakeAt: Date): Promise<SnoozedRecord> => {
  const record: SnoozedRecord = {
    id: email.id,
    account: requireAccount(),
    threadId: email.threadId,
    subject: email.subject,
    from: senderLabel(email.from),
    wakeAt: wakeAt.getTime(),
  };
  const { writer, labels } = await getMailProvider();

  await saveSnoozed(record);

  let movedId: string;
  try {
    const labelId = await labels.ensure(SNOOZE_LABEL);
    movedId = resolveModified(await writer.modify([email.id], { add: [labelId], remove: [SYSTEM_LABEL.inbox] }), email.id);
  } catch (error) {
    await removeSnoozed(email.id).catch(() => undefined);
    throw error;
  }

  dropFromInbox(email.id);
  return relocateSnoozed(record, movedId);
};

const returnToInbox = async (provider: MailProvider, record: Pick<SnoozedRecord, 'id'>, markUnread: boolean): Promise<boolean> => {
  const { reader, writer, labels } = provider;
  const labelId = await labels.ensure(SNOOZE_LABEL);
  const outcome = await writer.modify([record.id], {
    add: markUnread ? [SYSTEM_LABEL.inbox, SYSTEM_LABEL.unread] : [SYSTEM_LABEL.inbox],
    remove: [labelId],
  });
  if (outcome.failed.length > 0 && (await messageGone(reader, record.id))) {
    await removeSnoozed(record.id);
    return false;
  }
  const restoredId = resolveModified(outcome, record.id);
  await removeSnoozed(record.id);

  const restored = await reader.get(restoredId).catch(() => null);
  if (restored) addToInbox(restored);
  return true;
};

export const unsnoozeNow = async (record: Pick<SnoozedRecord, 'id'>): Promise<void> => {
  await returnToInbox(await getMailProvider(), record, false);
};

export const listUnscheduledSnoozed = async (scheduled: SnoozedRecord[]): Promise<UnscheduledSnooze[]> => {
  const { reader, labels } = await getMailProvider();
  const label = (await labels.list()).find(({ name }) => sameLabelName(name, SNOOZE_LABEL));
  if (!label) return [];
  const known = new Set(scheduled.map(({ id }) => id));
  const page = await reader.list({ kind: 'label', id: label.id }, { limit: UNSCHEDULED_LIMIT });
  return page.items
    .filter((email) => !known.has(email.id) && !email.labels.includes(SYSTEM_LABEL.inbox))
    .map(({ id, subject, from }) => ({ id, subject, from: senderLabel(from) }));
};

const wakeDue = async (): Promise<number> => {
  const account = getAccount();
  if (!account) return 0;

  const now = Date.now();
  const due = (await listSnoozed(account)).filter((record) => record.wakeAt <= now);
  if (due.length === 0) return 0;

  const provider = await getMailProvider();
  let woken = 0;
  for (const record of due) {
    try {
      if (await returnToInbox(provider, record, true)) woken += 1;
    } catch (error) {
      console.error('Failed to wake snoozed email', error);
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
