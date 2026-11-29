import { normalizeAccount } from '@/lib/account-data';
import { DEFAULT_PROVIDER_ID, isProviderId, type ProviderId } from './provider-id';

const SEPARATOR = ':';

export type AccountKey = `${ProviderId}${typeof SEPARATOR}${string}`;

export type ParsedAccountKey = { provider: ProviderId; address: string };

export const toAccountKey = (provider: ProviderId, address: string): AccountKey =>
  `${provider}${SEPARATOR}${normalizeAccount(address)}`;

export const parseAccountKey = (stored: string): ParsedAccountKey => {
  const separatorAt = stored.indexOf(SEPARATOR);
  const prefix = separatorAt > 0 ? stored.slice(0, separatorAt) : '';
  if (isProviderId(prefix)) return { provider: prefix, address: normalizeAccount(stored.slice(separatorAt + 1)) };
  return { provider: DEFAULT_PROVIDER_ID, address: normalizeAccount(stored) };
};
