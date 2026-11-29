import { gmailClient } from './client';
import { GmailApiError, HTTP_STATUS, ensureOk } from './errors';

export type GmailLabel = { id: string; name: string; type: 'system' | 'user' };

export type GmailLabelCounts = { messagesTotal: number; messagesUnread: number };

export type LabelMethods = {
  listLabels(): Promise<GmailLabel[]>;
  getLabelCounts(labelId: string, signal?: AbortSignal): Promise<GmailLabelCounts>;
  createLabel(name: string): Promise<GmailLabel>;
  ensureLabel(name: string): Promise<string>;
  updateLabel(id: string, name: string): Promise<GmailLabel>;
  deleteLabel(id: string): Promise<void>;
  batchModifyMessages(ids: string[], addLabels: string[], removeLabels: string[]): Promise<void>;
};

const NEW_LABEL_VISIBILITY = { labelListVisibility: 'labelShow', messageListVisibility: 'show' } as const;

const toLabel = ({ id, name, type }: GmailLabel): GmailLabel => ({ id, name, type });

export const sameLabelName = (a: string, b: string): boolean => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0;

const labelPath = (id: string): string => `users/me/labels/${encodeURIComponent(id)}`;

export const createLabelMethods = (token: string): LabelMethods => {
  const client = gmailClient(token, { throwHttpErrors: false });

  const listLabels = async (): Promise<GmailLabel[]> => {
    const res = await ensureOk('list labels', await client.get('users/me/labels'));
    const data = (await res.json()) as { labels?: GmailLabel[] };
    return (data.labels ?? []).map(toLabel);
  };

  const findLabel = async (name: string): Promise<GmailLabel | undefined> =>
    (await listLabels()).find((label) => sameLabelName(label.name, name));

  const postLabel = (name: string): Promise<Response> =>
    client.post('users/me/labels', { json: { name, ...NEW_LABEL_VISIBILITY } });

  return {
    listLabels,

    async getLabelCounts(labelId, signal) {
      const res = await ensureOk('read label counts', await client.get(labelPath(labelId), { signal }));
      const data = (await res.json()) as Partial<GmailLabelCounts>;
      return { messagesTotal: data.messagesTotal ?? 0, messagesUnread: data.messagesUnread ?? 0 };
    },

    async createLabel(name) {
      const res = await ensureOk('create label', await postLabel(name));
      return toLabel((await res.json()) as GmailLabel);
    },

    async ensureLabel(name) {
      const existing = await findLabel(name);
      if (existing) return existing.id;

      const res = await postLabel(name);
      if (res.status === HTTP_STATUS.conflict) {
        const raced = await findLabel(name);
        if (raced) return raced.id;
      }
      await ensureOk('create label', res);
      return ((await res.json()) as GmailLabel).id;
    },

    async updateLabel(id, name) {
      const res = await client.patch(labelPath(id), { json: { name } });
      if (res.status === HTTP_STATUS.conflict) {
        throw new GmailApiError(`A label named "${name}" already exists`, res.status);
      }
      await ensureOk('rename label', res);
      return toLabel((await res.json()) as GmailLabel);
    },

    async deleteLabel(id) {
      const res = await client.delete(labelPath(id));
      if (res.status === HTTP_STATUS.notFound) return;
      await ensureOk('delete label', res);
    },

    async batchModifyMessages(ids, addLabels, removeLabels) {
      if (ids.length === 0) return;
      const res = await client.post('users/me/messages/batchModify', {
        json: { ids, addLabelIds: addLabels, removeLabelIds: removeLabels },
      });
      await ensureOk('modify messages', res);
    },
  };
};
