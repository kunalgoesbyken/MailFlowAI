import type { ProviderCapabilities } from './capabilities';
import { GMAIL_CAPABILITIES } from './gmail/capabilities';
import { createGmailProvider } from './gmail/provider';
import type { MailProvider } from './ports';
import type { ProviderId } from './provider-id';

type ProviderEntry = {
  capabilities: ProviderCapabilities;
  create: (accessToken: string) => MailProvider;
};

const PROVIDERS: Record<ProviderId, ProviderEntry> = {
  gmail: { capabilities: GMAIL_CAPABILITIES, create: createGmailProvider },
};

export const capabilitiesOf = (provider: ProviderId): ProviderCapabilities => PROVIDERS[provider].capabilities;

export const createMailProvider = (provider: ProviderId, accessToken: string): MailProvider =>
  PROVIDERS[provider].create(accessToken);
