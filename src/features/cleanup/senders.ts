import { collator } from '@/lib/format';
import { senderLabel } from '@/lib/sender';
import { foldIgnoringAccents } from '@/lib/text-fold';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { ScannedMessage, SenderStats } from './types';

export type SenderSort = 'count' | 'unread' | 'readRate' | 'recent' | 'name';

export type SenderFilters = {
  query: string;
  unsubscribableOnly: boolean;
  unreadOnly: boolean;
};

export const SORT_LABELS: Record<SenderSort, string> = {
  count: 'Most emails',
  unread: 'Most unread',
  readRate: 'Least read',
  recent: 'Most recent',
  name: 'Name',
};

export const isSenderSort = (value: string): value is SenderSort => Object.keys(SORT_LABELS).includes(value);

export const DEFAULT_FILTERS: SenderFilters = { query: '', unsubscribableOnly: false, unreadOnly: false };

const SORTERS: Record<SenderSort, (a: SenderStats, b: SenderStats) => number> = {
  count: (a, b) => b.count - a.count,
  unread: (a, b) => b.unreadCount - a.unreadCount,
  readRate: (a, b) => a.readRate - b.readRate || b.count - a.count,
  recent: (a, b) => b.lastReceivedMs - a.lastReceivedMs,
  name: (a, b) => collator.compare(senderLabel(a), senderLabel(b)),
};

export const isUnread = (message: ScannedMessage): boolean => message.labelIds.includes(SYSTEM_LABEL.unread);

export const isInInbox = (message: ScannedMessage): boolean =>
  message.labelIds.includes(SYSTEM_LABEL.inbox) && !message.labelIds.includes(SYSTEM_LABEL.trash);

export const groupBySender = (messages: ScannedMessage[]): SenderStats[] => {
  const groups = new Map<string, SenderStats>();

  for (const message of messages) {
    const unread = isUnread(message);
    const existing = groups.get(message.senderKey);

    if (!existing) {
      groups.set(message.senderKey, {
        key: message.senderKey,
        email: message.senderEmail,
        name: message.senderName,
        count: 1,
        unreadCount: unread ? 1 : 0,
        readRate: 0,
        lastReceivedMs: message.dateMs,
        unsubscribe: message.unsubscribe,
        messageIds: [message.id],
      });
      continue;
    }

    existing.count += 1;
    if (unread) existing.unreadCount += 1;
    existing.messageIds.push(message.id);
    if (message.dateMs >= existing.lastReceivedMs) {
      existing.lastReceivedMs = message.dateMs;
      existing.email = message.senderEmail;
      existing.name = message.senderName || existing.name;
      existing.unsubscribe = message.unsubscribe ?? existing.unsubscribe;
    } else {
      existing.unsubscribe ??= message.unsubscribe;
    }
  }

  for (const stats of groups.values()) {
    stats.readRate = (stats.count - stats.unreadCount) / stats.count;
  }
  return [...groups.values()];
};

export const filterSenders = (senders: SenderStats[], filters: SenderFilters): SenderStats[] => {
  const query = foldIgnoringAccents(filters.query.trim());
  return senders.filter(
    (sender) =>
      (!query || foldIgnoringAccents(sender.email).includes(query) || foldIgnoringAccents(sender.name).includes(query)) &&
      (!filters.unsubscribableOnly || sender.unsubscribe !== null) &&
      (!filters.unreadOnly || sender.unreadCount > 0)
  );
};

export const sortSenders = (senders: SenderStats[], sort: SenderSort): SenderStats[] =>
  [...senders].sort(SORTERS[sort]);
