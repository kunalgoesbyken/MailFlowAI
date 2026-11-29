import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email } from '@/types/email';

type ListCall = { labelIds: string[]; pageToken?: string };

const mocks = vi.hoisted(() => ({
  pages: new Map<string, { ids: string[]; next: string | null }>(),
  calls: [] as ListCall[],
}));

vi.mock('@/features/flow/mail-service', () => ({
  getMailService: async () => ({
    listEmails: async (labelIds: string[], _size: number, pageToken?: string) => {
      mocks.calls.push({ labelIds, pageToken });
      const page = mocks.pages.get(pageToken ?? 'first') ?? { ids: [], next: null };
      return { emails: page.ids.map(makeEmail), nextPageToken: page.next };
    },
  }),
}));

const MINUTE = 60_000;
const BASE = Date.UTC(2026, 10, 27, 12);

function makeEmail(id: string): Email {
  return {
    id,
    threadId: `t-${id}`,
    snippet: '',
    subject: id,
    from: { email: 'a@example.com' },
    to: [],
    date: new Date(BASE + Number(id.slice(1)) * MINUTE),
    body: '',
    isUnread: false,
    labels: ['INBOX'],
  };
}

import { useAppStore } from '@/store';
import { loadMore, refreshFolder } from './mailbox';

const inboxIds = (): string[] => useAppStore.getState().emails.inbox.map((email) => email.id);

describe('folder loading', () => {
  beforeEach(() => {
    useAppStore.getState().logout();
    mocks.calls = [];
    mocks.pages = new Map([
      ['first', { ids: ['m6', 'm5', 'm4'], next: 'page-2' }],
      ['page-2', { ids: ['m3', 'm2', 'm1'], next: null }],
    ]);
  });

  it('loads the next page with the stored cursor', async () => {
    await refreshFolder('inbox');
    await loadMore('inbox');
    expect(mocks.calls.map((call) => call.pageToken)).toEqual([undefined, 'page-2']);
    expect(inboxIds()).toEqual(['m6', 'm5', 'm4', 'm3', 'm2', 'm1']);
    expect(useAppStore.getState().pagination.inbox).toMatchObject({ status: 'success', nextPageToken: null });
  });

  it('keeps page two when the inbox refreshes after load more', async () => {
    await refreshFolder('inbox');
    await loadMore('inbox');
    mocks.pages.set('first', { ids: ['m7', 'm6', 'm5'], next: 'page-2b' });
    await refreshFolder('inbox');
    expect(inboxIds()).toEqual(['m7', 'm6', 'm5', 'm4', 'm3', 'm2', 'm1']);
    expect(useAppStore.getState().pagination.inbox.nextPageToken).toBeNull();
  });

  it('refreshes the first page again instead of fetching page two on every poll', async () => {
    await refreshFolder('inbox');
    await refreshFolder('inbox');
    expect(mocks.calls.map((call) => call.pageToken)).toEqual([undefined, undefined]);
    expect(inboxIds()).toEqual(['m6', 'm5', 'm4']);
  });

  it('ignores a second request while one is loading', async () => {
    await Promise.all([refreshFolder('inbox'), refreshFolder('inbox'), loadMore('inbox')]);
    expect(mocks.calls).toHaveLength(1);
  });

  it('does nothing on load more when no page is left', async () => {
    mocks.pages.set('first', { ids: ['m1'], next: null });
    await refreshFolder('inbox');
    await loadMore('inbox');
    expect(mocks.calls).toHaveLength(1);
  });

  it('replaces mail restored from the offline cache with the first real page', async () => {
    useAppStore.getState().setEmails('inbox', ['m3', 'm2', 'm1'].map(makeEmail));
    await refreshFolder('inbox');
    expect(inboxIds()).toEqual(['m6', 'm5', 'm4']);
    expect(useAppStore.getState().pagination.inbox.nextPageToken).toBe('page-2');
  });

  it('loads each folder with its own label', async () => {
    await refreshFolder('sent');
    expect(mocks.calls[0].labelIds).toEqual(['SENT']);
    expect(useAppStore.getState().emails.sent.map((email) => email.id)).toEqual(['m6', 'm5', 'm4']);
    expect(inboxIds()).toEqual([]);
  });
});
