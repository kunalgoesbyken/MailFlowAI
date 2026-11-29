import { z } from 'zod';
import { create } from 'zustand';
import { useAppStore } from '@/store';
import type { UserProfile } from '@/types/email';
import { isOAuthConfigured, requestAccessToken, tokenErrorCode } from '@/services/gmail/oauth';
import { parseAccountKey, toAccountKey, type AccountKey } from '@/services/mail/account-key';
import { DEFAULT_PROVIDER_ID, PROVIDER_IDS, type ProviderId } from '@/services/mail/provider-id';
import { createMailProvider } from '@/services/mail/registry';
import { isTokenFresh } from '@/services/auth';
import { readRecordedAccount, recordActiveAccount } from '@/services/active-account';
import { clearAllTokens, getTimestamp, getToken, setTimestamp, storeToken } from '@/lib/token-storage';
import { hasPendingSends } from '@/features/flow/undo-send';
import { clearAccountData, sweepAccountData } from '@/lib/account-data';
import { UserFacingError } from '@/lib/errors';
import { reconnectAccount } from './reconnect';
import { session } from '@/lib/safe-storage';
import { describeSignInError } from '@/features/auth/sign-in-errors';
import { storageAccountOfKey } from '@/features/flow/account';
import { flushBeforeSignOut } from '@/features/sync/engine';

export const MAX_ACCOUNTS = 3;

export const hasRoomForAccount = (parkedCount: number): boolean => parkedCount + 1 < MAX_ACCOUNTS;

const PARKED_KEY = 'mailflow_parked_accounts';

const parkedSchema = z.array(
  z.object({
    provider: z.enum(PROVIDER_IDS).default(DEFAULT_PROVIDER_ID),
    email: z.string().min(1),
    access: z.string().nullable(),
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

const readSlot = (): SlotTokens => ({ access: getToken('access'), timestamp: getTimestamp() });

const hasSlot = (): boolean => Boolean(getToken('access'));

type VaultState = { active: AccountKey | null; parked: AccountKey[] };

export const useVaultStore = create<VaultState>(() => ({ active: null, parked: [] }));

export const refreshVault = (): void => {
  useVaultStore.setState({ active: getActiveAccount(), parked: readParked().map(keyOf) });
};

const writeParked = (accounts: StoredAccount[]): void => {
  if (accounts.length) session.writeJson(PARKED_KEY, accounts);
  else session.remove(PARKED_KEY);
};

const keyOfUser = (user: UserProfile | null): AccountKey | null =>
  user ? toAccountKey(user.provider ?? DEFAULT_PROVIDER_ID, user.emailAddress) : null;

const getActiveAccount = (): AccountKey | null => {
  if (!hasSlot()) return null;
  const recorded = readRecordedAccount();
  return recorded ? canonicalKey(recorded) : keyOfUser(useAppStore.getState().user);
};

const clearSlot = (): void => {
  clearAllTokens();
  recordActiveAccount(null);
};

const fillSlot = (account: StoredAccount): void => {
  clearSlot();
  if (account.access) storeToken('access', account.access);
  if (account.timestamp) setTimestamp(account.timestamp);
  recordActiveAccount(keyOf(account));
};

const parkActive = (): void => {
  const active = getActiveAccount();
  if (!active) return;
  const { provider, address } = parseAccountKey(active);
  writeParked([...readParked().filter((account) => keyOf(account) !== active), { provider, email: address, ...readSlot() }]);
};

const freshen = async (account: StoredAccount): Promise<StoredAccount> => {
  if (account.access && isTokenFresh(account.timestamp)) return account;
  try {
    return { ...account, access: await reconnectAccount(account.provider, account.email), timestamp: Date.now() };
  } catch (error) {
    if (error instanceof UserFacingError) throw error;
    throw new UserFacingError(`Could not open ${account.email}. Try again, or sign out of it and add it again.`);
  }
};

const assertNothingUnsent = (): void => {
  if (hasPendingSends()) throw new UserFacingError('A message is still sending. Wait a few seconds, then try again.');
  if (useAppStore.getState().compose) throw new UserFacingError('Send or close the message you are writing first.');
};

export const reloadMailbox = (): void => {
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

export const startAddAccount = async (): Promise<void> => {
  if (!isOAuthConfigured()) throw new UserFacingError('Google sign-in is not configured');
  if (getActiveAccount() && !hasRoomForAccount(readParked().length)) {
    throw new UserFacingError(`You can keep up to ${MAX_ACCOUNTS} accounts signed in`);
  }
  assertNothingUnsent();
  const token = await requestAccessToken({ prompt: 'select_account' }).catch((error: unknown) => {
    throw new UserFacingError(describeSignInError(tokenErrorCode(error)).message);
  });
  await completeSignIn('gmail', token);
  reloadMailbox();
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

export const completeSignIn = async (provider: ProviderId, accessToken: string): Promise<AccountKey> => {
  const { emailAddress } = await createMailProvider(provider, accessToken).reader.profile();
  const key = toAccountKey(provider, emailAddress);
  const active = getActiveAccount();

  if (active && active !== key) parkActive();
  writeParked(readParked().filter((account) => keyOf(account) !== key));
  fillSlot({
    provider,
    email: parseAccountKey(key).address,
    access: accessToken,
    timestamp: Date.now(),
  });
  useAppStore.getState().setUser({ emailAddress, provider });
  refreshVault();
  return key;
};

useAppStore.subscribe((state, previous) => {
  const key = keyOfUser(state.user);
  if (!key || key === keyOfUser(previous.user) || !hasSlot()) return;
  recordActiveAccount(key);
  refreshVault();
});
