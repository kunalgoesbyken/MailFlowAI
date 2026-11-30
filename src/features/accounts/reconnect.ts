import { acceptAccessToken } from '@/services/auth';
import { recordedActiveAccount } from '@/services/active-account';
import { requestAccessToken } from '@/services/gmail/oauth';
import { normalizeAccount } from '@/lib/account-data';
import { UserFacingError } from '@/lib/errors';
import { createMailProvider } from '@/services/mail/registry';
import type { ProviderId } from '@/services/mail/provider-id';

const NO_ACTIVE_ACCOUNT = 'There is no account to reconnect. Sign in again.';

export const reconnectAccount = async (provider: ProviderId, address: string): Promise<string> => {
  const token = await requestAccessToken({ prompt: '', loginHint: address });
  const { emailAddress } = await createMailProvider(provider, token).reader.profile();
  if (normalizeAccount(emailAddress) !== normalizeAccount(address)) {
    throw new UserFacingError(`That was a different Google account. Choose ${address} to continue.`);
  }
  return token;
};

export const continueSession = async (): Promise<void> => {
  const active = recordedActiveAccount();
  if (!active) throw new UserFacingError(NO_ACTIVE_ACCOUNT);
  acceptAccessToken(await reconnectAccount(active.provider, active.address));
};
