import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email } from '@/types/email';

const mocks = vi.hoisted(() => ({
  batches: [] as { ids: string[]; add: string[]; remove: string[] }[],
  failOnBatch: null as number | null,
}));

vi.mock('@/services/gmail/cleanup', () => ({ BATCH_MODIFY_LIMIT: 2 }));

vi.mock('@/features/flow/mail-service', () => ({
  getMailService: async () => ({
    batchModifyMessages: async (ids: string[], add: string[], remove: string[]) => {
      if (mocks.failOnBatch === mocks.batches.length) throw new Error('Gmail is down');
      mocks.batches.push({ ids, add, remove });
    },
  }),
}));

const { useAppStore } = await import('@/store');
const { archiveEmails, setRead, toggleLabel } = await import('./ops');

const email = (id: string, labels: string[] = ['INBOX', 'UNREAD']): Email => ({
  id,
  threadId: id,
  snippet: '',
  subject: id,
  from: { email: `${id}@example.com` },
  to: [],
  date: new Date(0),
  body: '',
  isUnread: labels.includes('UNREAD'),
  labels,
});

const inboxIds = (): string[] => useAppStore.getState().emails.inbox.map((item) => item.id);
const labelsOf = (id: string): string[] | undefined =>
  useAppStore.getState().emails.inbox.find((item) => item.id === id)?.labels;

describe('bulk label changes', () => {
  beforeEach(() => {
    mocks.batches = [];
    mocks.failOnBatch = null;
    useAppStore.getState().setEmails('inbox', ['a', 'b', 'c', 'd', 'e'].map((id) => email(id)));
  });

  it('archives in Gmail sized batches and hides the messages from the inbox', async () => {
    await archiveEmails(useAppStore.getState().emails.inbox.slice(0, 3));
    expect(mocks.batches.map((batch) => batch.ids)).toStrictEqual([['a', 'b'], ['c']]);
    expect(mocks.batches[0]).toMatchObject({ add: [], remove: ['INBOX'] });
    expect(inboxIds()).toStrictEqual(['d', 'e']);
  });

  it('brings back only the messages Gmail did not archive when a later batch fails', async () => {
    mocks.failOnBatch = 1;
    await expect(archiveEmails(useAppStore.getState().emails.inbox.slice(0, 4))).rejects.toThrow('Gmail is down');
    expect(inboxIds()).toStrictEqual(['c', 'd', 'e']);
    expect(labelsOf('c')).toStrictEqual(['INBOX', 'UNREAD']);
  });

  it('restores every message when the first batch fails', async () => {
    mocks.failOnBatch = 0;
    await expect(archiveEmails(useAppStore.getState().emails.inbox.slice(0, 2))).rejects.toThrow();
    expect(inboxIds()).toStrictEqual(['a', 'b', 'c', 'd', 'e']);
    expect(labelsOf('a')).toStrictEqual(['INBOX', 'UNREAD']);
  });

  it('keeps the unread flag in step with the UNREAD label', async () => {
    await setRead(useAppStore.getState().emails.inbox.slice(0, 1), true);
    const [first] = useAppStore.getState().emails.inbox;
    expect(first).toMatchObject({ isUnread: false, labels: ['INBOX'] });
  });

  it('adds a label only where it is missing and removes it once every message has it', async () => {
    useAppStore.getState().setEmails('inbox', [email('a', ['Work']), email('b', [])]);
    await toggleLabel(useAppStore.getState().emails.inbox, 'Work');
    expect(mocks.batches[0]).toStrictEqual({ ids: ['b'], add: ['Work'], remove: [] });

    await toggleLabel(useAppStore.getState().emails.inbox, 'Work');
    expect(mocks.batches[1]).toStrictEqual({ ids: ['a', 'b'], add: [], remove: ['Work'] });
    expect(labelsOf('a')).toStrictEqual([]);
  });
});
