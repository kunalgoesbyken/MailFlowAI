import { requireAccount } from '@/features/flow/account';
import { getMailService } from '@/features/flow/mail-service';
import { unsnoozeNow } from '@/features/flow/snooze';
import { listSnoozed } from '@/features/flow/snooze-store';
import { putHistory, type HistoryEntry } from './db';
import { revertGmailChanges } from './history';
import { restoreToInbox, applyLocalChange } from './inbox-sync';
import { INBOX_LABEL } from './labels';
import { useRulesStore } from './store';

export const undoHistoryEntry = async (entry: HistoryEntry): Promise<void> => {
  const account = requireAccount();
  if (entry.account !== account || entry.undoneAt !== null) return;
  const gmail = await getMailService();

  if (entry.snoozedUntil !== null) {
    const record = (await listSnoozed(account)).find((item) => item.id === entry.messageId);
    if (record) await unsnoozeNow(record);
  }
  await revertGmailChanges(gmail, entry);
  if (entry.removed.includes(INBOX_LABEL)) await restoreToInbox(gmail, entry.messageId);
  else applyLocalChange(entry.messageId, entry.removed, entry.added);

  await putHistory([{ ...entry, undoneAt: Date.now() }]);
  await useRulesStore.getState().refreshHistory();
};
