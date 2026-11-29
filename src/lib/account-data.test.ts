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

const PENDING_KEY = 'mailflow-accounts-pending-clear';

const loadRegistry = async () => {
  vi.resetModules();
  return import('./account-data');
};

describe('account-data', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('awaits every registered cleanup with the normalized account', async () => {
    const { clearAccountData, registerAccountCleanup } = await loadRegistry();
    const seen: string[] = [];
    registerAccountCleanup(async (account) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      seen.push(`idb:${account}`);
    });
    registerAccountCleanup((account) => {
      seen.push(`local:${account}`);
    });

    await clearAccountData('  Ann@Example.com ');

    expect(seen.sort()).toEqual(['idb:ann@example.com', 'local:ann@example.com']);
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('runs the other cleanups when one fails and remembers the account for a retry', async () => {
    const { clearAccountData, registerAccountCleanup } = await loadRegistry();
    const cleaned = vi.fn();
    registerAccountCleanup(async () => {
      throw new Error('blocked');
    });
    registerAccountCleanup(cleaned);

    await clearAccountData('ann@example.com');

    expect(cleaned).toHaveBeenCalledWith('ann@example.com');
    expect(JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]')).toEqual(['ann@example.com']);
  });

  it('retries pending accounts on the startup sweep and skips accounts that are signed in again', async () => {
    localStorage.setItem(PENDING_KEY, JSON.stringify(['gone@example.com', 'back@example.com']));
    const { registerAccountCleanup, sweepAccountData } = await loadRegistry();
    const cleaned = vi.fn();
    registerAccountCleanup(cleaned);

    await sweepAccountData(['Back@Example.com']);

    expect(cleaned.mock.calls).toEqual([['gone@example.com']]);
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('ignores a corrupted pending list', async () => {
    localStorage.setItem(PENDING_KEY, '{not json');
    const { registerAccountCleanup, sweepAccountData } = await loadRegistry();
    const cleaned = vi.fn();
    registerAccountCleanup(cleaned);

    await sweepAccountData([]);

    expect(cleaned).not.toHaveBeenCalled();
  });
});
