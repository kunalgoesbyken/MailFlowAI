import { useMemo } from 'react';
import { useAppStore } from '@/store';
import { getProviderId } from '@/features/flow/account';
import { getCapabilities } from '@/features/flow/mail-service';
import type { ProviderCapabilities } from '@/services/mail/capabilities';

export const useProviderCapabilities = (): ProviderCapabilities => {
  const provider = useAppStore(getProviderId);
  return useMemo(getCapabilities, [provider]);
};
