import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  pages: new Map<string, { ids: string[]; nextPageToken?: string }>(),
  calls: [] as (string | undefined)[],
  queries: [] as string[],
  aiPost: vi.fn(),
}));

vi.mock('@/lib/ai-client', () => ({ aiPost: mocks.aiPost }));

vi.mock('@/features/flow/mail-service', () => ({
  getMailService: async () => ({
    searchEmails: async (query: string, _max: number, pageToken?: string) => {
      mocks.calls.push(pageToken);
      mocks.queries.push(query);
      const page = mocks.pages.get(pageToken ?? 'first') ?? { ids: [] };
      return { emails: page.ids.map((id) => ({ id, labels: [] })), nextPageToken: page.nextPageToken ?? null };
    },
  }),
}));

const { useAppStore } = await import('@/store');
const { useSearchStore } = await import('./store');
const { loadMoreResults, runQuery, translateSearch } = await import('./run');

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

describe('natural language search', () => {
  beforeEach(() => {
    mocks.pages.clear();
    mocks.queries = [];
    mocks.aiPost.mockReset();
    useAppStore.getState().clearSearch();
    useSearchStore.setState({ draft: null, translating: null, running: null, active: null });
  });

  it('shows the translated Gmail query for review instead of running it', async () => {
    mocks.aiPost.mockResolvedValue({ query: 'from:"acme.com" has:attachment', filters: {} });
    await translateSearch('  invoices from acme with attachments ', ['Finance']);

    expect(mocks.aiPost).toHaveBeenCalledWith('/api/ai/search', expect.objectContaining({
      text: 'invoices from acme with attachments',
      labels: ['Finance'],
    }));
    expect(useSearchStore.getState().draft).toStrictEqual({
      text: 'invoices from acme with attachments',
      query: 'from:"acme.com" has:attachment',
      isFallback: false,
    });
    expect(useSearchStore.getState().translating).toBeNull();
    expect(mocks.queries).toStrictEqual([]);
  });

  it('offers the words as a plain search when the AI finds no filters', async () => {
    mocks.aiPost.mockResolvedValue({ query: '', filters: {} });
    await translateSearch('something vague', []);
    expect(useSearchStore.getState().draft).toStrictEqual({ text: 'something vague', query: 'something vague', isFallback: true });
  });

  it('falls back to a plain Gmail search when the AI fails', async () => {
    mocks.aiPost.mockRejectedValue(new Error('rate limited'));
    mocks.pages.set('first', { ids: ['m1'] });
    await translateSearch('factures de mars', []);

    expect(mocks.queries).toStrictEqual(['factures de mars']);
    expect(resultIds()).toStrictEqual(['m1']);
    expect(useSearchStore.getState()).toMatchObject({ draft: null, translating: null });
  });

  it('ignores a translation that finishes after a newer one started', async () => {
    let finishFirst: (value: unknown) => void = () => undefined;
    mocks.aiPost.mockImplementationOnce(() => new Promise((resolve) => (finishFirst = resolve)));
    mocks.aiPost.mockResolvedValueOnce({ query: 'newer', filters: {} });

    const first = translateSearch('older', []);
    await translateSearch('newer request', []);
    finishFirst({ query: 'older', filters: {} });
    await first;

    expect(useSearchStore.getState().draft?.query).toBe('newer');
  });
});
