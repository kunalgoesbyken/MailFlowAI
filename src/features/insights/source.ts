import { getMailProvider } from '@/features/flow/mail-service';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { MessageMeta } from '@/services/mail/types';
import { LIST_PAGE_SIZE } from './limits';
import type { MailboxCounts } from './types';

type RecentIds = { ids: string[]; complete: boolean };

export type InsightsSource = {
  getCounts(signal: AbortSignal): Promise<MailboxCounts>;
  listRecentIds(limit: number, signal: AbortSignal, onListed: (count: number) => void): Promise<RecentIds>;
  getMessage(id: string, signal: AbortSignal): Promise<MessageMeta>;
};

export const openInsightsSource = async (): Promise<InsightsSource> => {
  const { reader, labels } = await getMailProvider();

  return {
    async getCounts(signal) {
      const [profile, inbox] = await Promise.all([reader.profile(), labels.counts(SYSTEM_LABEL.inbox, signal)]);
      return { mailboxTotal: profile.total ?? 0, inboxTotal: inbox?.total ?? 0, inboxUnread: inbox?.unread ?? 0 };
    },

    async listRecentIds(limit, signal, onListed) {
      const ids = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await reader.listIds({ kind: 'all' }, { limit: Math.min(LIST_PAGE_SIZE, limit - ids.size), cursor });
        for (const id of page.items) {
          if (ids.size < limit) ids.add(id);
        }
        cursor = page.cursor ?? undefined;
        onListed(ids.size);
      } while (cursor && ids.size < limit && !signal.aborted);
      return { ids: [...ids], complete: !cursor };
    },

    getMessage: (id, signal) => reader.meta(id, signal),
  };
};
