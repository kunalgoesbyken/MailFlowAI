import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ cleanups: [] as ((account: string) => unknown)[] }));

vi.mock('@/lib/account-data', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/account-data')>()),
  registerAccountCleanup: (cleanup: (account: string) => unknown) => mocks.cleanups.push(cleanup),
}));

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

const { useAppStore } = await import('@/store');
const { accountScopedStorage } = await import('./scoped-storage');

const NAME = 'mailflow-test-store';
const OWNED_BY_BOB = JSON.stringify({ state: { owner: 'bob@example.com' } });

const signIn = (email: string | null): void =>
  useAppStore.getState().setUser(email ? { emailAddress: email } : null);

const ownerOf = (raw: string): string | null => (JSON.parse(raw) as { state: { owner?: string } }).state.owner ?? null;

describe('account scoped storage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    mocks.cleanups = [];
  });

  it('keeps each account’s data under its own key', async () => {
    const storage = accountScopedStorage<{ n: number }>(NAME);
    signIn('Ann@Example.com');
    await storage?.setItem(NAME, { state: { n: 1 }, version: 0 });
    signIn('bob@example.com');
    expect(await storage?.getItem(NAME)).toBeNull();
    await storage?.setItem(NAME, { state: { n: 2 }, version: 0 });
    signIn('ann@example.com');
    expect(await storage?.getItem(NAME)).toStrictEqual({ state: { n: 1 }, version: 0 });
  });

  it('migrates data saved before accounts existed to the first account that opens it', async () => {
    localStorage.setItem(NAME, JSON.stringify({ state: { n: 7 }, version: 0 }));
    const storage = accountScopedStorage<{ n: number }>(NAME);
    signIn('ann@example.com');

    expect(await storage?.getItem(NAME)).toStrictEqual({ state: { n: 7 }, version: 0 });
    expect(localStorage.getItem(NAME)).toBeNull();
    signIn('bob@example.com');
    expect(await storage?.getItem(NAME)).toBeNull();
  });

  it('gives legacy data to the account that owns it, not to whoever opens first', async () => {
    localStorage.setItem(NAME, OWNED_BY_BOB);
    const storage = accountScopedStorage<{ owner: string }>(NAME, ownerOf);

    signIn('ann@example.com');
    expect(await storage?.getItem(NAME)).toBeNull();
    signIn('bob@example.com');
    expect(await storage?.getItem(NAME)).toStrictEqual(JSON.parse(OWNED_BY_BOB));
  });

  it('registers a cleanup that removes only that account’s copy', async () => {
    const storage = accountScopedStorage<{ n: number }>(NAME);
    signIn('ann@example.com');
    await storage?.setItem(NAME, { state: { n: 1 }, version: 0 });
    signIn('bob@example.com');
    await storage?.setItem(NAME, { state: { n: 2 }, version: 0 });

    mocks.cleanups.forEach((cleanup) => cleanup('ann@example.com'));

    expect(await storage?.getItem(NAME)).toStrictEqual({ state: { n: 2 }, version: 0 });
    signIn('ann@example.com');
    expect(await storage?.getItem(NAME)).toBeNull();
  });
});
