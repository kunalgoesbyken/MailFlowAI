import { cn } from '@/lib/utils';
import { formatCount } from '@/lib/format';
import { plural } from '@/lib/plural';
import { useIsSignedIn } from '@/features/auth/useIsSignedIn';
import { useAiCreditsStatus } from './useAiCreditsStatus';

export function AiCreditsIndicator({ className }: { className?: string }) {
  const isSignedIn = useIsSignedIn();
  const { remaining, limit } = useAiCreditsStatus();

  if (!isSignedIn || remaining === null) return null;

  const summary =
    limit === null ? `${plural(remaining, 'AI credit')} left today` : `${formatCount(remaining)} of ${formatCount(limit)} AI credits left today`;

  return (
    <span role="img" aria-label={summary} title={summary} className={cn('text-xs tabular-nums text-ink-muted', className)}>
      {limit === null ? formatCount(remaining) : `${formatCount(remaining)}/${formatCount(limit)}`}
    </span>
  );
}
