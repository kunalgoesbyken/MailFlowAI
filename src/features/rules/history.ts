import type { GmailService } from '@/services/gmail';
import { formatWhen } from '@/features/flow/time-format';
import type { HistoryEntry } from './db';
import { INBOX_LABEL, STARRED_LABEL, UNREAD_LABEL } from './labels';

export const describeEntry = (entry: HistoryEntry): string => {
  const parts = entry.addedNames.map((name) => `Labelled ${name}`);
  if (entry.added.includes(STARRED_LABEL)) parts.push('Starred');
  if (entry.removed.includes(INBOX_LABEL)) parts.push('Archived');
  if (entry.removed.includes(UNREAD_LABEL)) parts.push('Marked read');
  if (entry.snoozedUntil !== null) parts.push(`Snoozed until ${formatWhen(entry.snoozedUntil)}`);
  if (entry.draftId) parts.push('Reply draft saved (not sent)');
  return parts.length > 0 ? parts.join(' · ') : 'Matched, nothing needed changing';
};

const changedLabels = (entry: HistoryEntry): boolean => entry.added.length > 0 || entry.removed.length > 0;

export const canUndo = (entry: HistoryEntry): boolean =>
  entry.undoneAt === null && (changedLabels(entry) || entry.snoozedUntil !== null || entry.draftId !== null);

export const revertGmailChanges = async (
  gmail: Pick<GmailService, 'deleteDraft' | 'modifyMessage'>,
  entry: HistoryEntry
): Promise<void> => {
  if (entry.draftId) await gmail.deleteDraft(entry.draftId);
  if (changedLabels(entry)) await gmail.modifyMessage(entry.messageId, entry.removed, entry.added);
};
