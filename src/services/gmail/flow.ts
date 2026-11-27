import { gmailClient } from './client';
import { EmailError } from './types';

export type GmailLabel = {
  id: string;
  name: string;
  type: 'system' | 'user';
};

export interface FlowMethods {
  listLabels(): Promise<GmailLabel[]>;
  ensureLabel(name: string): Promise<string>;
}

const CONFLICT_STATUS = 409;

export function createFlowMethods(getToken: () => string | null): FlowMethods {
  const client = () => {
    const token = getToken();
    if (!token) {
      throw new EmailError('No access token');
    }
    return gmailClient(token, { throwHttpErrors: false });
  };

  const listLabels = async (): Promise<GmailLabel[]> => {
    const res = await client().get('users/me/labels');
    if (!res.ok) {
      throw new EmailError(`Failed to list labels: ${res.statusText}`);
    }
    const data = (await res.json()) as { labels?: GmailLabel[] };
    return data.labels ?? [];
  };

  const findLabel = (labels: GmailLabel[], name: string) =>
    labels.find((label) => label.name.toLowerCase() === name.toLowerCase());

  return {
    listLabels,

    async ensureLabel(name) {
      const existing = findLabel(await listLabels(), name);
      if (existing) return existing.id;

      const res = await client().post('users/me/labels', {
        json: { name, labelListVisibility: 'labelShow', messageListVisibility: 'show' },
      });
      if (res.ok) {
        const created = (await res.json()) as GmailLabel;
        return created.id;
      }

      if (res.status === CONFLICT_STATUS) {
        const raced = findLabel(await listLabels(), name);
        if (raced) return raced.id;
      }
      throw new EmailError(`Failed to create label: ${res.statusText}`);
    },
  };
}
