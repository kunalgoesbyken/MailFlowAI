import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  refreshToken: vi.fn(),
  getUserProfile: vi.fn(),
}));

vi.mock('./gmail/oauth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./gmail/oauth')>()),
  getAuthUrl: () => 'https://accounts.google.com/',
  refreshToken: mocks.refreshToken,
}));

vi.mock('./gmail', () => ({
  createGmailService: (token: string) => ({ getUserProfile: () => mocks.getUserProfile(token) }),
}));

vi.mock('@/features/accounts/vault', () => ({ sweepSignedOutAccounts: async () => undefined }));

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

import { ACCESS_TOKEN_LIFETIME_MS, getValidAccessToken, hasStoredSession } from './auth';
import { OAuthTokenError } from './gmail/oauth';
import { restoreSession } from '@/features/auth/useBootstrapAuth';

const NOW = Date.UTC(2026, 10, 27, 12);
const MINUTE = 60_000;

const storeSession = (access: string | null, issuedAt: number | string | null, refresh: string | null = 'refresh-1') => {
  if (access) sessionStorage.setItem('gmail_access_token', access);
  if (refresh) sessionStorage.setItem('gmail_refresh_token', refresh);
  if (issuedAt !== null) sessionStorage.setItem('gmail_token_timestamp', String(issuedAt));
};

const issuedAt = (): string | null => sessionStorage.getItem('gmail_token_timestamp');

describe('auth', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.stubGlobal('sessionStorage', memoryStorage());
    mocks.refreshToken.mockReset();
    mocks.refreshToken.mockResolvedValue({ access_token: 'access-2', expires_in: 3599 });
    mocks.getUserProfile.mockReset();
    mocks.getUserProfile.mockResolvedValue({ emailAddress: 'ann@example.com', messagesTotal: 1 });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('getValidAccessToken', () => {
    it('returns a token that is still fresh without refreshing', async () => {
      storeSession('access-1', NOW - 10 * MINUTE);
      expect(await getValidAccessToken()).toBe('access-1');
      expect(mocks.refreshToken).not.toHaveBeenCalled();
    });

    it('refreshes an expired token and records when the new one was issued', async () => {
      storeSession('access-1', NOW - ACCESS_TOKEN_LIFETIME_MS - MINUTE);
      expect(await getValidAccessToken()).toBe('access-2');
      expect(issuedAt()).toBe(String(NOW));
      expect(await getValidAccessToken()).toBe('access-2');
      expect(mocks.refreshToken).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['missing', null],
      ['unreadable', 'not-a-number'],
    ])('treats a %s issue time as expired', async (_label, stamp) => {
      storeSession('access-1', stamp);
      expect(await getValidAccessToken()).toBe('access-2');
    });

    it('shares one refresh between parallel callers', async () => {
      storeSession(null, null);
      const tokens = await Promise.all([getValidAccessToken(), getValidAccessToken(), getValidAccessToken()]);
      expect(tokens).toEqual(['access-2', 'access-2', 'access-2']);
      expect(mocks.refreshToken).toHaveBeenCalledTimes(1);
    });

    it('keeps a rotated refresh token', async () => {
      mocks.refreshToken.mockResolvedValue({ access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3599 });
      storeSession(null, null);
      await getValidAccessToken();
      expect(sessionStorage.getItem('gmail_refresh_token')).toBe('refresh-2');
    });
  });

  describe('restoreSession', () => {
    it('reports signed out when nothing is stored', async () => {
      expect(await restoreSession()).toEqual({ kind: 'signed-out' });
      expect(mocks.getUserProfile).not.toHaveBeenCalled();
    });

    it('keeps the original issue time of a stored token instead of marking it fresh', async () => {
      const stamp = NOW - 50 * MINUTE;
      storeSession('access-1', stamp);
      expect(await restoreSession()).toEqual({ kind: 'signed-in', emailAddress: 'ann@example.com' });
      expect(issuedAt()).toBe(String(stamp));
      expect(mocks.getUserProfile).toHaveBeenCalledWith('access-1');
    });

    it('refreshes an expired stored token before reading the profile', async () => {
      storeSession('access-1', NOW - 2 * ACCESS_TOKEN_LIFETIME_MS);
      await restoreSession();
      expect(mocks.refreshToken).toHaveBeenCalledWith('refresh-1');
      expect(mocks.getUserProfile).toHaveBeenCalledWith('access-2');
    });

    it('fails and keeps the session when the refresh cannot reach Google', async () => {
      mocks.refreshToken.mockRejectedValue(new OAuthTokenError('Token refresh failed: 502', null));
      storeSession('access-1', NOW - 2 * ACCESS_TOKEN_LIFETIME_MS);
      await expect(restoreSession()).rejects.toThrow('502');
      expect(hasStoredSession()).toBe(true);
    });

    it('signs out instead of failing forever when Google revoked the refresh token', async () => {
      mocks.refreshToken.mockRejectedValue(new OAuthTokenError('Token refresh failed', 'invalid_grant'));
      storeSession('access-1', NOW - 2 * ACCESS_TOKEN_LIFETIME_MS);
      expect(await restoreSession()).toEqual({ kind: 'signed-out' });
      expect(hasStoredSession()).toBe(false);
      expect(mocks.getUserProfile).not.toHaveBeenCalled();
    });
  });
});
