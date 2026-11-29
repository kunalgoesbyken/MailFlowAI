import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GmailMessage } from '@/types/email';

const mocks = vi.hoisted(() => ({
  pages: new Map<string, { ids: string[]; nextPageToken?: string }>(),
  calls: [] as (string | undefined)[],
}));

vi.mock('@/features/flow/mail-service', () => ({
  getMailService: async () => ({
    searchMessages: async (_query: string, _max: number, pageToken?: string) => {
      mocks.calls.push(pageToken);
      const page = mocks.pages.get(pageToken ?? 'first') ?? { ids: [] };
      return { messages: page.ids.map((id) => ({ id, threadId: id })), nextPageToken: page.nextPageToken, resultSizeEstimate: 0 };
    },
    getBatchMessages: async (ids: string[]) => ids.map((id) => ({ id }) as GmailMessage),
    parseMessage: (message: GmailMessage) => ({ id: message.id, labels: [] }),
  }),
}));

const { useAppStore } = await import('@/store');
const { useSearchStore } = await import('./store');
const { appendUnseen, loadMoreResults, runQuery } = await import('./run');

const resultIds = (): string[] => useAppStore.getState().search.results.map((email) => email.id);

describe('search pagination', () => {
  beforeEach(() => {
    mocks.pages.clear();
    mocks.calls = [];
    useAppStore.getState().clearSearch();
  });

  it('loads the next page with the page token and appends it once', async () => {
    mocks.pages.set('first', { ids: ['a', 'b'], nextPageToken: 'p2' });
    mocks.pages.set('p2', { ids: ['b', 'c'], nextPageToken: 'p3' });
    mocks.pages.set('p3', { ids: ['d'] });

    await runQuery('from:acme.com');
    expect(resultIds()).toStrictEqual(['a', 'b']);
    expect(useSearchStore.getState().active?.nextPageToken).toBe('p2');

    await loadMoreResults();
    expect(resultIds()).toStrictEqual(['a', 'b', 'c']);

    await loadMoreResults();
    expect(resultIds()).toStrictEqual(['a', 'b', 'c', 'd']);
    expect(useSearchStore.getState().active).toMatchObject({ nextPageToken: null, loadingMore: false });

    await loadMoreResults();
    expect(mocks.calls).toStrictEqual([undefined, 'p2', 'p3']);
  });

  it('drops a late page after a new search started', async () => {
    mocks.pages.set('first', { ids: ['a'], nextPageToken: 'p2' });
    mocks.pages.set('p2', { ids: ['stale'] });
    await runQuery('old');
    const loading = loadMoreResults();
    mocks.pages.set('first', { ids: ['fresh'] });
    await runQuery('new');
    await loading;
    expect(resultIds()).toStrictEqual(['fresh']);
  });
});

describe('search pagination after the search ends', () => {
  it('does not bring results back when the search was cleared while a page loaded', async () => {
    mocks.calls = [];
    mocks.pages.clear();
    mocks.pages.set('first', { ids: ['a'], nextPageToken: 'p2' });
    mocks.pages.set('p2', { ids: ['late'] });
    await runQuery('acme');
    const loading = loadMoreResults();
    useAppStore.getState().clearSearch();
    await loading;
    expect(useAppStore.getState().search.isSearchMode).toBe(false);
    expect(resultIds()).toStrictEqual([]);
    expect(useSearchStore.getState().active).toBeNull();
  });
});

describe('appendUnseen', () => {
  it('keeps order and skips messages already listed', () => {
    const email = (id: string) => ({ id }) as never;
    expect(appendUnseen([email('a'), email('b')], [email('b'), email('c')]).map((item: { id: string }) => item.id)).toStrictEqual([
      'a',
      'b',
      'c',
    ]);
  });
});
