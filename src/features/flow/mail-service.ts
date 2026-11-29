import { createGmailService, type GmailService } from '@/services/gmail';
import { createMailProvider, capabilitiesOf } from '@/services/mail/registry';
import type { ProviderCapabilities } from '@/services/mail/capabilities';
import type { MailProvider } from '@/services/mail/ports';
import { getValidAccessToken } from '@/services/auth';
import { isDemoMode, demoProfileId } from '@/features/demo/is-demo';
import { DEFAULT_DEMO_PROFILE_ID } from '@/features/demo/profile-ids';
import { demoProfile } from '@/features/demo/profiles';
import { getProviderId } from './account';

export const getMailService = async (): Promise<GmailService> => createGmailService(await getValidAccessToken());

export const getCapabilities = (): ProviderCapabilities =>
  isDemoMode() ? demoProfile().capabilities : capabilitiesOf(getProviderId());

export const getMailProvider = async (): Promise<MailProvider> => {
  const provider = createMailProvider(getProviderId(), await getValidAccessToken());
  if (!isDemoMode() || demoProfileId() === DEFAULT_DEMO_PROFILE_ID) return provider;
  const { withDemoProfile } = await import('@/features/demo/profile-provider');
  return withDemoProfile(provider, demoProfile());
};
