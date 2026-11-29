import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { requireAccount } from '@/features/flow/account';
import { getMailProvider } from '@/features/flow/mail-service';
import { unsnoozeNow } from '@/features/flow/snooze';
import { listSnoozed } from '@/features/flow/snooze-store';
import { putHistory, type HistoryEntry } from './db';
import { revertChanges } from './history';
import { restoreToInbox, applyLocalChange } from './inbox-sync';
import { useRulesStore } from './store';

export const undoHistoryEntry = async (entry: HistoryEntry): Promise<void> => {
  const account = requireAccount();
  if (entry.account !== account || entry.undoneAt !== null) return;
  const { reader, writer } = await getMailProvider();

  if (entry.snoozedUntil !== null) {
    const record = (await listSnoozed(account)).find((item) => item.id === entry.messageId);
    if (record) await unsnoozeNow(record);
  }
  const messageId = await revertChanges(writer, entry);
  if (entry.removed.includes(SYSTEM_LABEL.inbox)) await restoreToInbox(reader, messageId);
  else applyLocalChange(messageId, entry.removed, entry.added);

  await putHistory([{ ...entry, undoneAt: Date.now() }]);
  await useRulesStore.getState().refreshHistory();
};
