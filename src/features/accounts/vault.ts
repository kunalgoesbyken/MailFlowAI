import { z } from 'zod';
import { create } from 'zustand';
import { useAppStore } from '@/store';
import { createGmailService } from '@/services/gmail';
import { refreshToken, type TokenResponse } from '@/services/gmail/oauth';
import { getOAuthConfig, initiateOAuth } from '@/services/auth';
import { clearAllTokens, getTimestamp, getToken, setTimestamp, storeToken } from '@/lib/token-storage';
import { hasPendingSends } from '@/features/flow/undo-send';
import { clearAccountData, normalizeAccount, sweepAccountData } from '@/lib/account-data';

export const MAX_ACCOUNTS = 3;

export const hasRoomForAccount = (parkedCount: number): boolean => parkedCount + 1 < MAX_ACCOUNTS;

const ADD_ACCOUNT_PROMPT = 'select_account consent';
const ACTIVE_KEY = 'mailflow_active_account';
const PARKED_KEY = 'mailflow_parked_accounts';

const parkedSchema = z.array(
  z.object({
    email: z.string().min(1),
    access: z.string().nullable(),
    refresh: z.string().nullable(),
    timestamp: z.number().nullable(),
  })
);

type StoredAccount = z.infer<typeof parkedSchema>[number];
type SlotTokens = Omit<StoredAccount, 'email'>;

const readSession = (key: string): string | null => {
  try {
    return typeof window === 'undefined' ? null : sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeSession = (key: string, value: string | null): void => {
  if (value === null) sessionStorage.removeItem(key);
  else sessionStorage.setItem(key, value);
};

const readParked = (): StoredAccount[] => {
  const raw = readSession(PARKED_KEY);
  if (!raw) return [];
  try {
    const parsed = parkedSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
};

const readSlot = (): SlotTokens => ({ access: getToken('access'), refresh: getToken('refresh'), timestamp: getTimestamp() });

const hasSlot = (): boolean => {
  const slot = readSlot();
  return Boolean(slot.access || slot.refresh);
};

type VaultState = { active: string | null; parked: string[] };

export const useVaultStore = create<VaultState>(() => ({ active: null, parked: [] }));

export const refreshVault = (): void => {
  useVaultStore.setState({ active: getActiveAccount(), parked: readParked().map((account) => account.email) });
};

const writeParked = (accounts: StoredAccount[]): void => {
  writeSession(PARKED_KEY, accounts.length ? JSON.stringify(accounts) : null);
};

const getActiveAccount = (): string | null => {
  if (!hasSlot()) return null;
  const recorded = readSession(ACTIVE_KEY);
  const signedIn = useAppStore.getState().user?.emailAddress;
  return recorded ?? (signedIn ? normalizeAccount(signedIn) : null);
};

const clearSlot = (): void => {
  clearAllTokens();
  writeSession(ACTIVE_KEY, null);
};

const fillSlot = (account: StoredAccount): void => {
  clearSlot();
  if (account.access) storeToken('access', account.access);
  if (account.refresh) storeToken('refresh', account.refresh);
  if (account.timestamp) setTimestamp(account.timestamp);
  writeSession(ACTIVE_KEY, account.email);
};

const parkActive = (): void => {
  const email = getActiveAccount();
  if (!email) return;
  writeParked([...readParked().filter((account) => account.email !== email), { email, ...readSlot() }]);
};

const freshen = async (account: StoredAccount): Promise<StoredAccount> => {
  if (!account.refresh) throw new Error(`${account.email} needs you to sign in again`);
  try {
    const tokens = await refreshToken(account.refresh);
    return { ...account, access: tokens.access_token, refresh: tokens.refresh_token ?? account.refresh, timestamp: Date.now() };
  } catch {
    throw new Error(`Could not open ${account.email}. Try again, or sign out of it and add it again.`);
  }
};

const assertNothingUnsent = (): void => {
  if (hasPendingSends()) throw new Error('A message is still sending. Wait a few seconds, then try again.');
  if (useAppStore.getState().compose) throw new Error('Send or close the message you are writing first.');
};

const reloadMailbox = (): void => {
  window.location.reload();
};

const activate = async (email: string): Promise<void> => {
  const target = readParked().find((account) => account.email === email);
  if (!target) throw new Error(`${email} is no longer signed in here`);
  const fresh = await freshen(target);
  parkActive();
  writeParked(readParked().filter((account) => account.email !== email));
  fillSlot(fresh);
  refreshVault();
  reloadMailbox();
};

export const switchAccount = async (email: string): Promise<void> => {
  if (email === getActiveAccount()) return;
  assertNothingUnsent();
  await activate(email);
};

export const signOutAccount = async (email: string): Promise<void> => {
  if (email !== getActiveAccount()) {
    writeParked(readParked().filter((account) => account.email !== email));
    refreshVault();
    await clearAccountData(email);
    return;
  }

  assertNothingUnsent();
  const remaining = readParked();
  clearSlot();
  useAppStore.getState().logout();
  await clearAccountData(email);
  for (const next of remaining) {
    try {
      await activate(next.email);
      return;
    } catch {
      continue;
    }
  }
  refreshVault();
  reloadMailbox();
};

export const startAddAccount = (): void => {
  if (!getOAuthConfig().clientId) throw new Error('Google sign-in is not configured');
  if (getActiveAccount() && !hasRoomForAccount(readParked().length)) {
    throw new Error(`You can keep up to ${MAX_ACCOUNTS} accounts signed in`);
  }
  assertNothingUnsent();
  initiateOAuth(ADD_ACCOUNT_PROMPT);
};

const signedInAccounts = (): string[] =>
  [getActiveAccount(), ...readParked().map((account) => account.email)].filter((email) => email !== null);

export const signOutAll = async (): Promise<void> => {
  assertNothingUnsent();
  const accounts = signedInAccounts();
  clearSlot();
  writeParked([]);
  useAppStore.getState().logout();
  refreshVault();
  await Promise.all(accounts.map(clearAccountData));
  reloadMailbox();
};

export const sweepSignedOutAccounts = (): Promise<void> =>
  sweepAccountData(signedInAccounts());

export const completeSignIn = async (tokens: TokenResponse): Promise<string> => {
  const profile = await createGmailService(tokens.access_token).getUserProfile();
  const email = normalizeAccount(profile.emailAddress);
  const active = getActiveAccount();
  const earlier = active === email ? readSlot() : readParked().find((account) => account.email === email);

  if (active && active !== email) parkActive();
  writeParked(readParked().filter((account) => account.email !== email));
  fillSlot({
    email,
    access: tokens.access_token,
    refresh: tokens.refresh_token ?? earlier?.refresh ?? null,
    timestamp: Date.now(),
  });
  useAppStore.getState().setUser({ emailAddress: profile.emailAddress });
  refreshVault();
  return email;
};

useAppStore.subscribe((state, previous) => {
  const email = state.user?.emailAddress;
  if (!email || email === previous.user?.emailAddress || !hasSlot()) return;
  try {
    writeSession(ACTIVE_KEY, normalizeAccount(email));
  } catch {
    return;
  }
  refreshVault();
});
