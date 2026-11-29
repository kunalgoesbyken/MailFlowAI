import { beforeEach, describe, expect, it, vi } from 'vitest';

const memoryStorage = (): Storage => {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
};

const ALICE = 'alice@example.org';
const BOB = 'bob@example.org';

const load = async () => {
  vi.resetModules();
  const { useAppStore } = await import('@/store');
  const { useSnippetsStore } = await import('./snippets-store');
  const { clearAccountData } = await import('@/lib/account-data');
  const signIn = (emailAddress: string | null) =>
    useAppStore.getState().setUser(emailAddress ? { emailAddress, name: emailAddress } : null);
  return { useSnippetsStore, signIn, clearAccountData };
};

describe('snippets store', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('keeps each account to its own snippets', async () => {
    const { useSnippetsStore, signIn } = await load();
    signIn(ALICE);
    useSnippetsStore.getState().saveSnippet({ trigger: 'thx', body: 'Thanks, Alice' }, null);

    signIn(BOB);
    expect(useSnippetsStore.getState().snippets).toEqual([]);

    signIn(ALICE);
    expect(useSnippetsStore.getState().snippets.map((snippet) => snippet.body)).toEqual(['Thanks, Alice']);
  });

  it('forgets the snippets in memory on sign out and deletes them with the account data', async () => {
    const { useSnippetsStore, signIn, clearAccountData } = await load();
    signIn(ALICE);
    useSnippetsStore.getState().saveSnippet({ trigger: 'thx', body: 'Thanks' }, null);

    signIn(null);
    expect(useSnippetsStore.getState().snippets).toEqual([]);

    await clearAccountData(ALICE);
    signIn(ALICE);
    expect(useSnippetsStore.getState().snippets).toEqual([]);
  });

  it('ignores stored data that is not a snippet list', async () => {
    localStorage.setItem(`mailflow-snippets:${ALICE}`, JSON.stringify({ state: { snippets: [{ id: 1 }] }, version: 0 }));
    const { useSnippetsStore, signIn } = await load();
    signIn(ALICE);
    expect(useSnippetsStore.getState().snippets).toEqual([]);
  });
});
