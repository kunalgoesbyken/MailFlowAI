import { formatCount } from '@/lib/format';
import { plural } from '@/lib/plural';
import { useAiCreditsStatus } from './useAiCreditsStatus';

export const AiCreditsMeter = () => {
  const { remaining, limit } = useAiCreditsStatus();

  if (remaining === null) return null;

  return (
    <p className="text-xs text-ink-muted">
      {limit === null
        ? `${plural(remaining, 'AI credit')} left today`
        : `${formatCount(remaining)} of ${formatCount(limit)} AI credits left today`}
    </p>
  );
};
