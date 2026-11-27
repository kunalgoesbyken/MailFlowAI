import type { GmailMessage } from '@/types/email';
import { getValidAccessToken } from '@/services/auth';
import { createCleanupApi } from '@/services/gmail/cleanup';
import { getMailService } from '@/features/flow/mail-service';
import { LIST_PAGE_SIZE } from './limits';
import { INSIGHT_HEADERS } from './parse';
import type { MailboxCounts } from './types';

export type RecentIds = { ids: string[]; complete: boolean };

export type InsightsSource = {
  getCounts(signal: AbortSignal): Promise<MailboxCounts>;
  listRecentIds(limit: number, signal: AbortSignal, onListed: (count: number) => void): Promise<RecentIds>;
  getMessage(id: string, signal: AbortSignal): Promise<GmailMessage>;
};

const INBOX_LABEL = 'INBOX';

const createGmailInsightsSource = async (): Promise<InsightsSource> => {
  const gmail = await getMailService();
  const token = await getValidAccessToken();
  const metadata = createCleanupApi(() => token);

  return {
    async getCounts(signal) {
      const [profile, inbox] = await Promise.all([gmail.getUserProfile(), gmail.getLabelCounts(INBOX_LABEL, signal)]);
      return { mailboxTotal: profile.messagesTotal ?? 0, inboxTotal: inbox.messagesTotal, inboxUnread: inbox.messagesUnread };
    },

    async listRecentIds(limit, signal, onListed) {
      const ids = new Set<string>();
      let pageToken: string | undefined;
      do {
        const page = await gmail.listMessages([], Math.min(LIST_PAGE_SIZE, limit - ids.size), pageToken);
        for (const message of page.messages ?? []) {
          if (ids.size < limit) ids.add(message.id);
        }
        pageToken = page.nextPageToken;
        onListed(ids.size);
      } while (pageToken && ids.size < limit && !signal.aborted);
      return { ids: [...ids], complete: !pageToken };
    },

    getMessage(id, signal) {
      return metadata.getMetadata(id, INSIGHT_HEADERS, signal);
    },
  };
};

let factory: () => Promise<InsightsSource> = createGmailInsightsSource;

export const setInsightsSourceFactory = (next: () => Promise<InsightsSource>): void => {
  factory = next;
};

export const openInsightsSource = (): Promise<InsightsSource> => factory();
