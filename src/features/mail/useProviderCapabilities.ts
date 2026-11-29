import { useAppStore } from '@/store';
import { getProviderId } from '@/features/flow/account';
import type { ProviderCapabilities } from '@/services/mail/capabilities';
import { capabilitiesOf } from '@/services/mail/registry';

export const useProviderCapabilities = (): ProviderCapabilities => capabilitiesOf(useAppStore(getProviderId));
