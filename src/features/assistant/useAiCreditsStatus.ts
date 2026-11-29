import { useEffect } from 'react';
import { refreshAiCredits } from '@/lib/ai-client';
import { useAiCredits } from '@/lib/ai-credits-store';
import { useUsesCredits } from '@/features/local-ai/useUsesCredits';

type CreditsStatus = { remaining: number | null; limit: number | null };

const NO_CREDITS: CreditsStatus = { remaining: null, limit: null };

let pendingRefresh: Promise<void> | null = null;

const refreshOnce = (): void => {
  pendingRefresh ??= refreshAiCredits().finally(() => {
    pendingRefresh = null;
  });
};

export const useAiCreditsStatus = (): CreditsStatus => {
  const remaining = useAiCredits((state) => state.remaining);
  const limit = useAiCredits((state) => state.limit);
  const usesCredits = useUsesCredits(true);

  useEffect(() => {
    if (usesCredits) refreshOnce();
  }, [usesCredits]);

  return usesCredits ? { remaining, limit } : NO_CREDITS;
};
