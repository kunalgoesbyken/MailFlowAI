import { session } from '@/lib/safe-storage';
import { parseAccountKey, type AccountKey } from '@/services/mail/account-key';
import { DEFAULT_PROVIDER_ID, type ProviderId } from '@/services/mail/provider-id';

const ACTIVE_KEY = 'mailflow_active_account';

export const readRecordedAccount = (): string | null => session.get(ACTIVE_KEY);

export const recordActiveAccount = (key: AccountKey | null): void => {
  if (key === null) session.remove(ACTIVE_KEY);
  else session.set(ACTIVE_KEY, key);
};

export const recordedActiveAccount = (): { provider: ProviderId; address: string } | null => {
  const recorded = readRecordedAccount();
  return recorded ? parseAccountKey(recorded) : null;
};

export const activeProviderId = (): ProviderId => recordedActiveAccount()?.provider ?? DEFAULT_PROVIDER_ID;
