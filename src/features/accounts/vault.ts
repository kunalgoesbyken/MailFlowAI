import { z } from 'zod';
import { create } from 'zustand';
import { useAppStore } from '@/store';
import type { UserProfile } from '@/types/email';
import { refreshToken, type TokenResponse } from '@/services/gmail/oauth';
import { parseAccountKey, toAccountKey, type AccountKey } from '@/services/mail/account-key';
import { DEFAULT_PROVIDER_ID, PROVIDER_IDS, type ProviderId } from '@/services/mail/provider-id';
import { createMailProvider } from '@/services/mail/registry';
import { getOAuthConfig, initiateOAuth } from '@/services/auth';
import { clearAllTokens, getTimestamp, getToken, setTimestamp, storeToken } from '@/lib/token-storage';
import { hasPendingSends } from '@/features/flow/undo-send';
import { clearAccountData, sweepAccountData } from '@/lib/account-data';
import { UserFacingError } from '@/lib/errors';
import { session } from '@/lib/safe-storage';
import { storageAccountOfKey } from '@/features/flow/account';
import { flushBeforeSignOut } from '@/features/sync/engine';

export const MAX_ACCOUNTS = 3;

export const hasRoomForAccount = (parkedCount: number): boolean => parkedCount + 1 < MAX_ACCOUNTS;

const ADD_ACCOUNT_PROMPT = 'select_account consent';
const ACTIVE_KEY = 'mailflow_active_account';
const PARKED_KEY = 'mailflow_parked_accounts';

const parkedSchema = z.array(
  z.object({
    provider: z.enum(PROVIDER_IDS).default(DEFAULT_PROVIDER_ID),
    email: z.string().min(1),
    access: z.string().nullable(),
    refresh: z.string().nullable(),
    timestamp: z.number().nullable(),
  })
);

type StoredAccount = z.infer<typeof parkedSchema>[number];
type SlotTokens = Omit<StoredAccount, 'provider' | 'email'>;

const keyOf = ({ provider, email }: Pick<StoredAccount, 'provider' | 'email'>): AccountKey => toAccountKey(provider, email);

const canonicalKey = (stored: string): AccountKey => {
  const { provider, address } = parseAccountKey(stored);
  return toAccountKey(provider, address);
};

const readParked = (): StoredAccount[] => session.readJson(PARKED_KEY, parkedSchema) ?? [];

const readSlot = (): SlotTokens => ({ access: getToken('access'), refresh: getToken('refresh'), timestamp: getTimestamp() });

const hasSlot = (): boolean => {
  const slot = readSlot();
  return Boolean(slot.access || slot.refresh);
};

type VaultState = { active: AccountKey | null; parked: AccountKey[] };

export const useVaultStore = create<VaultState>(() => ({ active: null, parked: [] }));

export const refreshVault = (): void => {
  useVaultStore.setState({ active: getActiveAccount(), parked: readParked().map(keyOf) });
};

const writeParked = (accounts: StoredAccount[]): void => {
  if (accounts.length) session.writeJson(PARKED_KEY, accounts);
  else session.remove(PARKED_KEY);
};

const writeActive = (key: AccountKey | null): void => {
  if (key === null) session.remove(ACTIVE_KEY);
  else session.set(ACTIVE_KEY, key);
};

const keyOfUser = (user: UserProfile | null): AccountKey | null =>
  user ? toAccountKey(user.provider ?? DEFAULT_PROVIDER_ID, user.emailAddress) : null;

const getActiveAccount = (): AccountKey | null => {
  if (!hasSlot()) return null;
  const recorded = session.get(ACTIVE_KEY);
  return recorded ? canonicalKey(recorded) : keyOfUser(useAppStore.getState().user);
};

export const recordedActiveAccount = (): { provider: ProviderId; address: string } | null => {
  const recorded = session.get(ACTIVE_KEY);
  return recorded ? parseAccountKey(recorded) : null;
};

export const activeProviderId = (): ProviderId => recordedActiveAccount()?.provider ?? DEFAULT_PROVIDER_ID;

const clearSlot = (): void => {
  clearAllTokens();
  writeActive(null);
};

const fillSlot = (account: StoredAccount): void => {
  clearSlot();
  if (account.access) storeToken('access', account.access);
  if (account.refresh) storeToken('refresh', account.refresh);
  if (account.timestamp) setTimestamp(account.timestamp);
  writeActive(keyOf(account));
};

const parkActive = (): void => {
  const active = getActiveAccount();
  if (!active) return;
  const { provider, address } = parseAccountKey(active);
  writeParked([...readParked().filter((account) => keyOf(account) !== active), { provider, email: address, ...readSlot() }]);
};

const freshen = async (account: StoredAccount): Promise<StoredAccount> => {
  if (!account.refresh) throw new UserFacingError(`${account.email} needs you to sign in again`);
  try {
    const tokens = await refreshToken(account.refresh);
    return { ...account, access: tokens.access_token, refresh: tokens.refresh_token ?? account.refresh, timestamp: Date.now() };
  } catch {
    throw new UserFacingError(`Could not open ${account.email}. Try again, or sign out of it and add it again.`);
  }
};

const assertNothingUnsent = (): void => {
  if (hasPendingSends()) throw new UserFacingError('A message is still sending. Wait a few seconds, then try again.');
  if (useAppStore.getState().compose) throw new UserFacingError('Send or close the message you are writing first.');
};

const reloadMailbox = (): void => {
  window.location.reload();
};

const activate = async (key: AccountKey): Promise<void> => {
  const target = readParked().find((account) => keyOf(account) === key);
  if (!target) throw new UserFacingError(`${parseAccountKey(key).address} is no longer signed in here`);
  const fresh = await freshen(target);
  parkActive();
  writeParked(readParked().filter((account) => keyOf(account) !== key));
  fillSlot(fresh);
  refreshVault();
  reloadMailbox();
};

export const switchAccount = async (key: AccountKey): Promise<void> => {
  if (key === getActiveAccount()) return;
  assertNothingUnsent();
  await activate(key);
};

export const signOutAccount = async (key: AccountKey): Promise<void> => {
  if (key !== getActiveAccount()) {
    writeParked(readParked().filter((account) => keyOf(account) !== key));
    refreshVault();
    await clearAccountData(storageAccountOfKey(key));
    return;
  }

  assertNothingUnsent();
  await flushBeforeSignOut();
  const remaining = readParked();
  clearSlot();
  useAppStore.getState().logout();
  await clearAccountData(storageAccountOfKey(key));
  for (const next of remaining) {
    try {
      await activate(keyOf(next));
      return;
    } catch {
      continue;
    }
  }
  refreshVault();
  reloadMailbox();
};

export const startAddAccount = (): void => {
  if (!getOAuthConfig().clientId) throw new UserFacingError('Google sign-in is not configured');
  if (getActiveAccount() && !hasRoomForAccount(readParked().length)) {
    throw new UserFacingError(`You can keep up to ${MAX_ACCOUNTS} accounts signed in`);
  }
  assertNothingUnsent();
  initiateOAuth(ADD_ACCOUNT_PROMPT);
};

const signedInAccounts = (): AccountKey[] =>
  [getActiveAccount(), ...readParked().map(keyOf)].filter((key) => key !== null);

export const signOutAll = async (): Promise<void> => {
  assertNothingUnsent();
  await flushBeforeSignOut();
  const accounts = signedInAccounts();
  clearSlot();
  writeParked([]);
  useAppStore.getState().logout();
  refreshVault();
  await Promise.all(accounts.map((key) => clearAccountData(storageAccountOfKey(key))));
  reloadMailbox();
};

export const sweepSignedOutAccounts = (): Promise<void> =>
  sweepAccountData(signedInAccounts().map(storageAccountOfKey));

export const completeSignIn = async (provider: ProviderId, tokens: TokenResponse): Promise<AccountKey> => {
  const { emailAddress } = await createMailProvider(provider, tokens.access_token).reader.profile();
  const key = toAccountKey(provider, emailAddress);
  const active = getActiveAccount();
  const earlier = active === key ? readSlot() : readParked().find((account) => keyOf(account) === key);

  if (active && active !== key) parkActive();
  writeParked(readParked().filter((account) => keyOf(account) !== key));
  fillSlot({
    provider,
    email: parseAccountKey(key).address,
    access: tokens.access_token,
    refresh: tokens.refresh_token ?? earlier?.refresh ?? null,
    timestamp: Date.now(),
  });
  useAppStore.getState().setUser({ emailAddress, provider });
  refreshVault();
  return key;
};

useAppStore.subscribe((state, previous) => {
  const key = keyOfUser(state.user);
  if (!key || key === keyOfUser(previous.user) || !hasSlot()) return;
  writeActive(key);
  refreshVault();
});
