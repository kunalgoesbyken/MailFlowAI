import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  refreshToken: vi.fn(),
  initiateOAuth: vi.fn(),
  clearAccountData: vi.fn(async (_account: string) => undefined),
  reload: vi.fn(),
  pendingSends: false,
}));

const PROFILE_BY_TOKEN: Record<string, string> = {
  'ann-access': 'Ann@Example.com',
  'bob-access': 'bob@example.com',
  'cat-access': 'cat@example.com',
};

vi.mock('@/services/gmail', () => ({
  createGmailService: (token: string) => ({
    getUserProfile: async () => ({ emailAddress: PROFILE_BY_TOKEN[token], messagesTotal: 0 }),
  }),
}));

vi.mock('@/services/gmail/oauth', () => ({ refreshToken: mocks.refreshToken }));

vi.mock('@/services/auth', () => ({
  getOAuthConfig: () => ({ clientId: 'client', redirectUri: 'https://mail.test/auth/callback' }),
  initiateOAuth: mocks.initiateOAuth,
}));

vi.mock('@/features/flow/undo-send', () => ({ hasPendingSends: () => mocks.pendingSends }));

vi.mock('@/lib/account-data', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/account-data')>()),
  clearAccountData: mocks.clearAccountData,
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

vi.stubGlobal('window', { location: { reload: mocks.reload } });
vi.stubGlobal('localStorage', memoryStorage());

const { useAppStore } = await import('@/store');
const vault = await import('./vault');

const tokens = (name: string) => ({ access_token: `${name}-access`, refresh_token: `${name}-refresh`, expires_in: 3599 });

const slot = () => ({
  access: sessionStorage.getItem('gmail_access_token'),
  refresh: sessionStorage.getItem('gmail_refresh_token'),
});

const signInMany = async (...names: string[]): Promise<void> => {
  for (const name of names) await vault.completeSignIn(tokens(name));
};

describe('account vault', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { location: { reload: mocks.reload } });
    vi.stubGlobal('sessionStorage', memoryStorage());
    useAppStore.getState().logout();
    useAppStore.getState().closeCompose();
    mocks.pendingSends = false;
    mocks.reload.mockReset();
    mocks.initiateOAuth.mockReset();
    mocks.clearAccountData.mockClear();
    mocks.refreshToken.mockReset();
    mocks.refreshToken.mockImplementation(async (refresh: string) => ({
      access_token: refresh.replace('refresh', 'fresh'),
      expires_in: 3599,
    }));
  });

  it('keeps today’s single account flow: the first sign-in fills the active slot', async () => {
    expect(await vault.completeSignIn(tokens('ann'))).toBe('ann@example.com');
    expect(slot()).toStrictEqual({ access: 'ann-access', refresh: 'ann-refresh' });
    expect(vault.useVaultStore.getState()).toStrictEqual({ active: 'ann@example.com', parked: [] });
    expect(useAppStore.getState().isAuthenticated).toBe(true);
  });

  it('parks the open account with its own refresh token when another one is added', async () => {
    await signInMany('ann', 'bob');
    expect(slot()).toStrictEqual({ access: 'bob-access', refresh: 'bob-refresh' });
    expect(vault.useVaultStore.getState()).toStrictEqual({ active: 'bob@example.com', parked: ['ann@example.com'] });
  });

  it('switches with the target account’s refresh token and reloads the mailbox', async () => {
    await signInMany('ann', 'bob');
    await vault.switchAccount('ann@example.com');

    expect(mocks.refreshToken).toHaveBeenCalledWith('ann-refresh');
    expect(slot()).toStrictEqual({ access: 'ann-fresh', refresh: 'ann-refresh' });
    expect(vault.useVaultStore.getState()).toStrictEqual({ active: 'ann@example.com', parked: ['bob@example.com'] });
    expect(mocks.reload).toHaveBeenCalledTimes(1);

    await vault.switchAccount('bob@example.com');
    expect(mocks.refreshToken).toHaveBeenLastCalledWith('bob-refresh');
  });

  it('leaves the open account untouched when a switch fails', async () => {
    await signInMany('ann', 'bob');
    mocks.refreshToken.mockRejectedValue(new Error('invalid_grant'));
    await expect(vault.switchAccount('ann@example.com')).rejects.toThrow('ann@example.com');
    expect(slot()).toStrictEqual({ access: 'bob-access', refresh: 'bob-refresh' });
    expect(mocks.reload).not.toHaveBeenCalled();
  });

  it('refuses to switch while a message is being written or sent', async () => {
    await signInMany('ann', 'bob');
    useAppStore.getState().openCompose({ to: 'x@example.com' });
    await expect(vault.switchAccount('ann@example.com')).rejects.toThrow();
    useAppStore.getState().closeCompose();
    mocks.pendingSends = true;
    await expect(vault.switchAccount('ann@example.com')).rejects.toThrow();
    expect(mocks.refreshToken).not.toHaveBeenCalled();
  });

  it('signs out of a parked account and keeps the open one', async () => {
    await signInMany('ann', 'bob');
    await vault.signOutAccount('ann@example.com');

    expect(mocks.clearAccountData).toHaveBeenCalledWith('ann@example.com');
    expect(slot()).toStrictEqual({ access: 'bob-access', refresh: 'bob-refresh' });
    expect(vault.useVaultStore.getState().parked).toStrictEqual([]);
    expect(mocks.reload).not.toHaveBeenCalled();
  });

  it('signing out of the open account clears its data, then opens the next account', async () => {
    await signInMany('ann', 'bob');
    await vault.signOutAccount('bob@example.com');

    expect(mocks.clearAccountData).toHaveBeenCalledWith('bob@example.com');
    expect(slot()).toStrictEqual({ access: 'ann-fresh', refresh: 'ann-refresh' });
    expect(vault.useVaultStore.getState()).toStrictEqual({ active: 'ann@example.com', parked: [] });
    expect(mocks.reload).toHaveBeenCalledTimes(1);
  });

  it('keeps the earlier refresh token when Google does not send a new one', async () => {
    await signInMany('ann', 'bob');
    await vault.completeSignIn({ access_token: 'ann-access', expires_in: 3599 });
    expect(slot()).toStrictEqual({ access: 'ann-access', refresh: 'ann-refresh' });
    expect(vault.useVaultStore.getState().parked).toStrictEqual(['bob@example.com']);
  });

  it('stops adding accounts at the limit', async () => {
    await signInMany('ann', 'bob', 'cat');
    expect(vault.useVaultStore.getState().parked).toHaveLength(vault.MAX_ACCOUNTS - 1);
    expect(() => vault.startAddAccount()).toThrow(String(vault.MAX_ACCOUNTS));
    expect(mocks.initiateOAuth).not.toHaveBeenCalled();
  });

  it('signs out of every account and clears all their data', async () => {
    await signInMany('ann', 'bob');
    await vault.signOutAll();
    expect(mocks.clearAccountData.mock.calls.map(([account]) => account).sort()).toStrictEqual([
      'ann@example.com',
      'bob@example.com',
    ]);
    expect(slot()).toStrictEqual({ access: null, refresh: null });
    expect(useAppStore.getState().isAuthenticated).toBe(false);
  });
});
