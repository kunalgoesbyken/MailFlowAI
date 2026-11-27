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

export const DEFAULT_FILTERS: SenderFilters = { query: '', unsubscribableOnly: false, unreadOnly: false };

const SORTERS: Record<SenderSort, (a: SenderStats, b: SenderStats) => number> = {
  count: (a, b) => b.count - a.count,
  unread: (a, b) => b.unreadCount - a.unreadCount,
  readRate: (a, b) => a.readRate - b.readRate || b.count - a.count,
  recent: (a, b) => b.lastReceivedMs - a.lastReceivedMs,
  name: (a, b) => (a.name || a.email).localeCompare(b.name || b.email),
};

export const isUnread = (message: ScannedMessage): boolean => message.labelIds.includes('UNREAD');

export const isInInbox = (message: ScannedMessage): boolean =>
  message.labelIds.includes('INBOX') && !message.labelIds.includes('TRASH');

export const groupBySender = (messages: ScannedMessage[]): SenderStats[] => {
  const groups = new Map<string, SenderStats>();

  for (const message of messages) {
    const unread = isUnread(message);
    const existing = groups.get(message.senderEmail);

    if (!existing) {
      groups.set(message.senderEmail, {
        email: message.senderEmail,
        name: message.senderName,
        count: 1,
        unreadCount: unread ? 1 : 0,
        readRate: unread ? 0 : 1,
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
  const query = filters.query.trim().toLowerCase();
  return senders.filter(
    (sender) =>
      (!query || sender.email.includes(query) || sender.name.toLowerCase().includes(query)) &&
      (!filters.unsubscribableOnly || sender.unsubscribe !== null) &&
      (!filters.unreadOnly || sender.unreadCount > 0)
  );
};

export const sortSenders = (senders: SenderStats[], sort: SenderSort): SenderStats[] =>
  [...senders].sort(SORTERS[sort]);
