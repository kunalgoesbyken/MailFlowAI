import ky, { HTTPError } from 'ky';
import type { GmailMessage } from '@/types/email';
import { EmailError, GMAIL_API_BASE } from './types';

export const BATCH_MODIFY_LIMIT = 1000;
export const LIST_PAGE_SIZE = 500;

export type MessagePage = { ids: string[]; nextPageToken?: string };
export type GmailLabel = { id: string; name: string };

export type CleanupApi = {
  listMessageIds(labelId: string, pageToken?: string, signal?: AbortSignal): Promise<MessagePage>;
  getMetadata(id: string, headers: readonly string[], signal?: AbortSignal): Promise<GmailMessage>;
  batchModify(ids: string[], addLabelIds: string[], removeLabelIds: string[]): Promise<void>;
  listLabels(): Promise<GmailLabel[]>;
  createLabel(name: string): Promise<GmailLabel>;
};

export const createCleanupApi = (getToken: () => string | null): CleanupApi => {
  const client = () => {
    const token = getToken();
    if (!token) throw new EmailError('No access token');
    return ky.create({ prefix: GMAIL_API_BASE, headers: { Authorization: `Bearer ${token}` } });
  };

  const listLabels = async (): Promise<GmailLabel[]> => {
    const data = await client().get('users/me/labels').json<{ labels?: GmailLabel[] }>();
    return data.labels ?? [];
  };

  return {
    async listMessageIds(labelId, pageToken, signal) {
      const searchParams = new URLSearchParams({ labelIds: labelId, maxResults: String(LIST_PAGE_SIZE) });
      if (pageToken) searchParams.set('pageToken', pageToken);
      const data = await client()
        .get('users/me/messages', { searchParams, signal })
        .json<{ messages?: { id: string }[]; nextPageToken?: string }>();
      return { ids: (data.messages ?? []).map((message) => message.id), nextPageToken: data.nextPageToken };
    },

    getMetadata(id, headers, signal) {
      const searchParams = new URLSearchParams({ format: 'metadata' });
      for (const header of headers) searchParams.append('metadataHeaders', header);
      return client().get(`users/me/messages/${encodeURIComponent(id)}`, { searchParams, signal }).json<GmailMessage>();
    },

    async batchModify(ids, addLabelIds, removeLabelIds) {
      if (ids.length === 0 || ids.length > BATCH_MODIFY_LIMIT) {
        throw new EmailError(`batchModify takes 1 to ${BATCH_MODIFY_LIMIT} ids`);
      }
      await client().post('users/me/messages/batchModify', { json: { ids, addLabelIds, removeLabelIds } });
    },

    listLabels,

    async createLabel(name) {
      try {
        return await client()
          .post('users/me/labels', {
            json: { name, labelListVisibility: 'labelShow', messageListVisibility: 'show' },
          })
          .json<GmailLabel>();
      } catch (error) {
        if (error instanceof HTTPError && error.response.status === 409) {
          const existing = (await listLabels()).find((label) => label.name === name);
          if (existing) return existing;
        }
        throw error;
      }
    },
  };
};
