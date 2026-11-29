import type { GmailMessage } from '@/types/email';
import { gmailClient } from './client';
import { GmailApiError } from './errors';
import { createLabelMethods, type GmailLabel } from './labels';

export const BATCH_MODIFY_LIMIT = 1000;
export const LIST_PAGE_SIZE = 500;

export type MessageIdPage = { ids: string[]; nextPageToken?: string };

export type CleanupApi = {
  listMessageIds(labelId: string, pageToken?: string, signal?: AbortSignal): Promise<MessageIdPage>;
  getMetadata(id: string, headers: readonly string[], signal?: AbortSignal): Promise<GmailMessage>;
  batchModify(ids: string[], addLabelIds: string[], removeLabelIds: string[]): Promise<void>;
  listLabels(): Promise<GmailLabel[]>;
  createLabel(name: string): Promise<Pick<GmailLabel, 'id' | 'name'>>;
};

export const createCleanupApi = (token: string): CleanupApi => {
  const client = gmailClient(token);
  const labels = createLabelMethods(token);

  return {
    async listMessageIds(labelId, pageToken, signal) {
      const searchParams = new URLSearchParams({ labelIds: labelId, maxResults: String(LIST_PAGE_SIZE) });
      if (pageToken) searchParams.set('pageToken', pageToken);
      const data = await client
        .get('users/me/messages', { searchParams, signal })
        .json<{ messages?: { id: string }[]; nextPageToken?: string }>();
      return { ids: (data.messages ?? []).map((message) => message.id), nextPageToken: data.nextPageToken };
    },

    getMetadata(id, headers, signal) {
      const searchParams = new URLSearchParams({ format: 'metadata' });
      for (const header of headers) searchParams.append('metadataHeaders', header);
      return client.get(`users/me/messages/${encodeURIComponent(id)}`, { searchParams, signal }).json<GmailMessage>();
    },

    async batchModify(ids, addLabelIds, removeLabelIds) {
      if (ids.length === 0 || ids.length > BATCH_MODIFY_LIMIT) {
        throw new GmailApiError(`batchModify takes 1 to ${BATCH_MODIFY_LIMIT} ids`);
      }
      await client.post('users/me/messages/batchModify', { json: { ids, addLabelIds, removeLabelIds } });
    },

    listLabels: labels.listLabels,

    createLabel: async (name) => ({ id: await labels.ensureLabel(name), name }),
  };
};
