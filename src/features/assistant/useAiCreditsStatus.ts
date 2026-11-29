import { useEffect } from 'react';
import { refreshAiCredits } from '@/lib/ai-client';
import { useAiCredits } from '@/lib/ai-credits-store';

type CreditsStatus = { remaining: number | null; limit: number | null };

let pendingRefresh: Promise<void> | null = null;

const refreshOnce = (): void => {
  pendingRefresh ??= refreshAiCredits().finally(() => {
    pendingRefresh = null;
  });
};

export const useAiCreditsStatus = (): CreditsStatus => {
  const remaining = useAiCredits((state) => state.remaining);
  const limit = useAiCredits((state) => state.limit);

  useEffect(refreshOnce, []);

  return { remaining, limit };
};
