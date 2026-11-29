import { useEffect } from 'react';
import { plural } from '@/lib/plural';
import { refreshAiCredits } from '@/lib/ai-client';
import { useAiCredits } from '@/lib/ai-credits-store';

export const AiCreditsMeter = () => {
  const remaining = useAiCredits((state) => state.remaining);
  const limit = useAiCredits((state) => state.limit);

  useEffect(() => {
    void refreshAiCredits();
  }, []);

  if (remaining === null) return null;

  return (
    <p className="text-xs text-neutral-500">
      {limit === null
        ? `${plural(remaining, 'AI credit')} left today`
        : `${remaining.toLocaleString()} of ${limit.toLocaleString()} AI credits left today`}
    </p>
  );
};
