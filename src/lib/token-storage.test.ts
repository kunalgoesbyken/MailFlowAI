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

const loadInBrowser = async () => {
  vi.resetModules();
  vi.stubGlobal('window', {});
  return import('./token-storage');
};

describe('token storage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('sessionStorage', memoryStorage());
  });

  it('moves tokens saved by older versions out of localStorage into this tab', async () => {
    localStorage.setItem('access_token', 'access-1');
    localStorage.setItem('refresh_token', 'refresh-1');
    localStorage.setItem('token_timestamp', '1700000000000');

    const tokens = await loadInBrowser();

    expect(tokens.getToken('access')).toBe('access-1');
    expect(tokens.getToken('refresh')).toBe('refresh-1');
    expect(tokens.getTimestamp()).toBe(1_700_000_000_000);
    expect(localStorage.length).toBe(0);
  });

  it('clears every stored field', async () => {
    const tokens = await loadInBrowser();
    tokens.storeToken('access', 'access-1');
    tokens.storeToken('refresh', 'refresh-1');
    tokens.setTimestamp(1);

    tokens.clearAllTokens();

    expect(sessionStorage.length).toBe(0);
    expect(tokens.getTimestamp()).toBeNull();
  });

  it('reports no token instead of throwing when storage is blocked', async () => {
    const tokens = await loadInBrowser();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(tokens.getToken('access')).toBeNull();
  });
});
