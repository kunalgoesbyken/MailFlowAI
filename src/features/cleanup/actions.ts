import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { LabelChange } from '@/services/mail/types';
import type { ScannedMessage } from './types';
import { isUnread } from './senders';

export type BulkActionKind = 'archive' | 'trash' | 'markRead';

export const COLD_LABEL_NAME = 'MailFlow/Cold';

export const BULK_ACTIONS: Record<
  BulkActionKind,
  { change: LabelChange; applies: (message: ScannedMessage) => boolean; verb: string; past: string }
> = {
  archive: { change: { add: [], remove: [SYSTEM_LABEL.inbox] }, applies: () => true, verb: 'Archive', past: 'Archived' },
  trash: { change: { add: [SYSTEM_LABEL.trash], remove: [] }, applies: () => true, verb: 'Move to trash', past: 'Moved to trash' },
  markRead: { change: { add: [], remove: [SYSTEM_LABEL.unread] }, applies: isUnread, verb: 'Mark as read', past: 'Marked as read' },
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
