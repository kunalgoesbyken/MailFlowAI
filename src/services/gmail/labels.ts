import { z } from 'zod';
import { UserFacingError } from '@/lib/errors';
import { sameLabelName } from '@/services/mail/label-name';
import { gmailClient } from './client';
import { HTTP_STATUS, ensureOk, readJson } from './response';

const labelSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['system', 'user']).catch('user'),
});

const labelListSchema = z.object({ labels: z.array(labelSchema).default([]) });

const labelCountsSchema = z.object({
  messagesTotal: z.number().default(0),
  messagesUnread: z.number().default(0),
});

export type GmailLabel = z.infer<typeof labelSchema>;

type GmailLabelCounts = z.infer<typeof labelCountsSchema>;

export type LabelMethods = {
  listLabels(): Promise<GmailLabel[]>;
  getLabelCounts(labelId: string, signal?: AbortSignal): Promise<GmailLabelCounts>;
  createLabel(name: string): Promise<GmailLabel>;
  findLabel(name: string): Promise<GmailLabel | undefined>;
  ensureLabel(name: string, visibility?: LabelVisibility): Promise<string>;
  updateLabel(id: string, name: string): Promise<GmailLabel>;
  deleteLabel(id: string): Promise<void>;
  batchModifyMessages(ids: string[], addLabels: string[], removeLabels: string[]): Promise<void>;
};

const LABEL_VISIBILITY = {
  shown: { labelListVisibility: 'labelShow', messageListVisibility: 'show' },
  hidden: { labelListVisibility: 'labelHide', messageListVisibility: 'hide' },
} as const;

export type LabelVisibility = keyof typeof LABEL_VISIBILITY;

const labelPath = (id: string): string => `users/me/labels/${encodeURIComponent(id)}`;

export const createLabelMethods = (token: string): LabelMethods => {
  const client = gmailClient(token, { throwHttpErrors: false });

  const listLabels = async (): Promise<GmailLabel[]> =>
    (await readJson('list labels', client.get('users/me/labels'), labelListSchema)).labels;

  const findLabel = async (name: string): Promise<GmailLabel | undefined> =>
    (await listLabels()).find((label) => sameLabelName(label.name, name));

  const postLabel = (name: string, visibility: LabelVisibility = 'shown'): Promise<Response> =>
    client.post('users/me/labels', { json: { name, ...LABEL_VISIBILITY[visibility] } });

  return {
    listLabels,

    findLabel,

    getLabelCounts: (labelId, signal) =>
      readJson('read label counts', client.get(labelPath(labelId), { signal }), labelCountsSchema),

    createLabel: (name) => readJson('create label', postLabel(name), labelSchema),

    async ensureLabel(name, visibility) {
      const existing = await findLabel(name);
      if (existing) return existing.id;

      const res = await postLabel(name, visibility);
      if (res.status === HTTP_STATUS.conflict) {
        const raced = await findLabel(name);
        if (raced) return raced.id;
      }
      return (await readJson('create label', res, labelSchema)).id;
    },

    async updateLabel(id, name) {
      const res = await client.patch(labelPath(id), { json: { name } });
      if (res.status === HTTP_STATUS.conflict) throw new UserFacingError(`A label named "${name}" already exists`);
      return readJson('rename label', res, labelSchema);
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
