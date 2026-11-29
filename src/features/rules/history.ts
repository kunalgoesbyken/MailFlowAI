import { resolveModified } from '@/features/flow/modified-id';
import type { MailWriter } from '@/services/mail/ports';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { formatWhen } from '@/features/flow/time-format';
import type { HistoryEntry } from './db';

export const describeEntry = (entry: HistoryEntry): string => {
  const parts = entry.addedNames.map((name) => `Labelled ${name}`);
  if (entry.added.includes(SYSTEM_LABEL.starred)) parts.push('Starred');
  if (entry.removed.includes(SYSTEM_LABEL.inbox)) parts.push('Archived');
  if (entry.removed.includes(SYSTEM_LABEL.unread)) parts.push('Marked read');
  if (entry.snoozedUntil !== null) parts.push(`Snoozed until ${formatWhen(entry.snoozedUntil)}`);
  if (entry.draftId) parts.push('Reply draft saved (not sent)');
  return parts.length > 0 ? parts.join(' · ') : 'Matched, nothing needed changing';
};

const changedLabels = (entry: HistoryEntry): boolean => entry.added.length > 0 || entry.removed.length > 0;

export const canUndo = (entry: HistoryEntry): boolean =>
  entry.undoneAt === null && (changedLabels(entry) || entry.snoozedUntil !== null || entry.draftId !== null);

export const revertChanges = async (
  writer: Pick<MailWriter, 'deleteDraft' | 'modify'>,
  entry: HistoryEntry
): Promise<string> => {
  if (entry.draftId) await writer.deleteDraft(entry.draftId);
  if (!changedLabels(entry)) return entry.messageId;
  const outcome = await writer.modify([entry.messageId], { add: entry.removed, remove: entry.added });
  return resolveModified(outcome, entry.messageId);
};
