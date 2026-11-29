import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email } from '@/types/email';
import type { GmailLabel } from '@/services/gmail/labels';

const mocks = vi.hoisted(() => ({
  labels: [] as GmailLabel[],
  failRenames: new Set<string>(),
  deleted: [] as string[],
}));

vi.mock('@/features/flow/mail-service', () => ({
  getMailService: async () => ({
    listLabels: async () => mocks.labels.map((label) => ({ ...label })),
    createLabel: async (name: string) => {
      const label: GmailLabel = { id: `id-${name}`, name, type: 'user' };
      mocks.labels.push(label);
      return label;
    },
    updateLabel: async (id: string, name: string) => {
      if (mocks.failRenames.has(id)) throw new Error('Gmail refused');
      const label = mocks.labels.find((item) => item.id === id);
      if (!label) throw new Error('missing');
      label.name = name;
      return label;
    },
    deleteLabel: async (id: string) => {
      mocks.deleted.push(id);
      mocks.labels = mocks.labels.filter((label) => label.id !== id);
    },
    listEmails: async () => ({ emails: [], nextPageToken: null }),
  }),
}));

const { useAppStore } = await import('@/store');
const { useLabelsStore } = await import('./store');
const { useSearchStore } = await import('@/features/search/store');
const { filterByLabel } = await import('@/features/search/run');
const { createLabel, deleteLabel, renameLabel } = await import('./actions');

const label = (id: string, name: string, type: GmailLabel['type'] = 'user'): GmailLabel => ({ id, name, type });

const email = (id: string, labels: string[]): Email => ({
  id,
  threadId: id,
  snippet: '',
  subject: id,
  from: { email: 'a@example.com' },
  to: [],
  date: new Date(0),
  body: '',
  isUnread: false,
  labels,
});

const names = (): string[] => useLabelsStore.getState().labels.map((item) => item.name);

describe('label actions', () => {
  beforeEach(async () => {
    mocks.labels = [
      label('INBOX', 'INBOX', 'system'),
      label('l1', 'Clients'),
      label('l2', 'Clients/Acme'),
      label('l3', 'Clients/Été'),
      label('l4', 'Café'),
    ];
    mocks.failRenames.clear();
    mocks.deleted = [];
    useAppStore.getState().clearSearch();
    useLabelsStore.getState().reset();
    await useLabelsStore.getState().load();
  });

  it.each([
    ['an empty name', '   ', 'Enter a label name'],
    ['the reserved MailFlow prefix', 'MailFlow/Inbox', 'reserved'],
    ['a name that differs only in case', 'café', 'already exists'],
  ])('rejects %s before calling Gmail', async (_label, name, message) => {
    await expect(createLabel(name)).rejects.toThrow(message);
    expect(names()).not.toContain(name.trim());
  });

  it('allows a name that differs by accent from an existing one', async () => {
    await createLabel('Cafe');
    expect(names()).toContain('Cafe');
  });

  it('moves nested labels with a renamed parent and reports the ones Gmail refused', async () => {
    mocks.failRenames.add('l3');
    const result = await renameLabel({ id: 'l1', name: 'Clients', type: 'user' }, ' Customers ');

    expect(result).toStrictEqual({ name: 'Customers', failedChildren: 1 });
    expect(names()).toEqual(expect.arrayContaining(['Customers', 'Customers/Acme', 'Clients/Été']));
  });

  it('removes a deleted label from loaded messages without deleting them, and ends its filter', async () => {
    useAppStore.getState().setEmails('inbox', [email('m1', ['INBOX', 'l4']), email('m2', ['INBOX'])]);
    await filterByLabel('l4', 'Café');
    expect(useSearchStore.getState().active?.scope).toMatchObject({ kind: 'label', labelId: 'l4' });

    await deleteLabel({ id: 'l4', name: 'Café', type: 'user' });

    expect(mocks.deleted).toStrictEqual(['l4']);
    expect(useAppStore.getState().emails.inbox.map((item) => [item.id, item.labels])).toStrictEqual([
      ['m1', ['INBOX']],
      ['m2', ['INBOX']],
    ]);
    expect(useAppStore.getState().search.isSearchMode).toBe(false);
    expect(names()).not.toContain('Café');
  });
});
