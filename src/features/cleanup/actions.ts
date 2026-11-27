import type { LabelChange, ScannedMessage } from './types';
import { isUnread } from './senders';

export type BulkActionKind = 'archive' | 'trash' | 'markRead';

export const COLD_LABEL_NAME = 'MailFlow/Cold';

export const BULK_ACTIONS: Record<
  BulkActionKind,
  { change: LabelChange; applies: (message: ScannedMessage) => boolean; verb: string; past: string }
> = {
  archive: { change: { add: [], remove: ['INBOX'] }, applies: () => true, verb: 'Archive', past: 'Archived' },
  trash: { change: { add: ['TRASH'], remove: [] }, applies: () => true, verb: 'Move to trash', past: 'Moved to trash' },
  markRead: { change: { add: [], remove: ['UNREAD'] }, applies: isUnread, verb: 'Mark as read', past: 'Marked as read' },
};

export const invertChange = (change: LabelChange): LabelChange => ({ add: change.remove, remove: change.add });

export const applyChangeLocally = (
  messages: ScannedMessage[],
  ids: ReadonlySet<string>,
  change: LabelChange
): ScannedMessage[] =>
  messages.map((message) => {
    if (!ids.has(message.id)) return message;
    const kept = message.labelIds.filter((id) => !change.remove.includes(id));
    const added = change.add.filter((id) => !kept.includes(id));
    return { ...message, labelIds: [...kept, ...added] };
  });

export const chunk = <T>(items: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
};
