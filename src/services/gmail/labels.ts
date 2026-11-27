import ky from 'ky';
import { EmailError, GMAIL_API_BASE } from './types';

export type GmailLabel = { id: string; name: string };

export interface LabelMethods {
  listLabels(): Promise<GmailLabel[]>;
  createLabel(name: string): Promise<GmailLabel>;
  updateLabel(id: string, name: string): Promise<GmailLabel>;
  deleteLabel(id: string): Promise<void>;
  batchModifyMessages(ids: string[], addLabels: string[], removeLabels: string[]): Promise<void>;
}

const CONFLICT_STATUS = 409;
const NOT_FOUND_STATUS = 404;

export const createLabelMethods = (getToken: () => string | null): LabelMethods => {
  const client = () => {
    const token = getToken();
    if (!token) throw new EmailError('No access token');
    return ky.create({
      prefix: GMAIL_API_BASE,
      headers: { Authorization: `Bearer ${token}` },
      throwHttpErrors: false,
    });
  };

  const failure = async (action: string, res: Response): Promise<EmailError> =>
    new EmailError(`Failed to ${action}: ${res.status} ${(await res.text()) || res.statusText}`);

  return {
    async listLabels() {
      const res = await client().get('users/me/labels');
      if (!res.ok) throw await failure('list labels', res);
      const data = (await res.json()) as { labels?: GmailLabel[] };
      return (data.labels ?? []).map(({ id, name }) => ({ id, name }));
    },

    async createLabel(name) {
      const res = await client().post('users/me/labels', {
        json: { name, labelListVisibility: 'labelShow', messageListVisibility: 'show' },
      });
      if (!res.ok) throw await failure('create label', res);
      const data = (await res.json()) as GmailLabel;
      return { id: data.id, name: data.name };
    },

    async updateLabel(id, name) {
      const res = await client().patch(`users/me/labels/${encodeURIComponent(id)}`, { json: { name } });
      if (res.status === CONFLICT_STATUS) throw new EmailError(`A label named "${name}" already exists`);
      if (!res.ok) throw await failure('rename label', res);
      const data = (await res.json()) as GmailLabel;
      return { id: data.id, name: data.name };
    },

    async deleteLabel(id) {
      const res = await client().delete(`users/me/labels/${encodeURIComponent(id)}`);
      if (res.status === NOT_FOUND_STATUS) return;
      if (!res.ok) throw await failure('delete label', res);
    },

    async batchModifyMessages(ids, addLabels, removeLabels) {
      if (ids.length === 0) return;
      const res = await client().post('users/me/messages/batchModify', {
        json: { ids, addLabelIds: addLabels, removeLabelIds: removeLabels },
      });
      if (!res.ok) throw await failure('modify messages', res);
    },
  };
};
