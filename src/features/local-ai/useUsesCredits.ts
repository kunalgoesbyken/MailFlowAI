import { useEffect } from 'react';
import { useAiGate } from '@/lib/ai-credits-store';
import { isDemoMode } from '@/features/demo/is-demo';
import { usesServer } from './backend';
import { refreshLocalAi, useLocalAiStore } from './store';

export const useUsesCredits = (serverFallback = false): boolean => {
  const status = useLocalAiStore((state) => state.status);

  useEffect(() => {
    if (!isDemoMode() && useLocalAiStore.getState().status === 'checking') void refreshLocalAi();
  }, []);

  return usesServer(status, serverFallback);
};

export const useCreditGate = (serverFallback = false): ReturnType<typeof useAiGate> => {
  const gate = useAiGate();
  return useUsesCredits(serverFallback) ? gate : { disabled: false, title: undefined };
};
