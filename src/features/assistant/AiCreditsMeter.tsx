import { useEffect } from 'react';
import { formatCount } from '@/lib/format';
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
    <p className="text-xs text-ink-muted">
      {limit === null
        ? `${plural(remaining, 'AI credit')} left today`
        : `${formatCount(remaining)} of ${formatCount(limit)} AI credits left today`}
    </p>
  );
};
