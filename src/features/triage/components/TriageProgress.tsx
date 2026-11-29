import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTriageStore } from '../store';

type TriageProgressProps = {
  onStop: () => void;
  onResume: () => void;
};

export function TriageProgress({ onStop, onResume }: TriageProgressProps) {
  const status = useTriageStore((state) => state.status);
  const done = useTriageStore((state) => state.done);
  const total = useTriageStore((state) => state.total);
  const message = useTriageStore((state) => state.message);

  if (status === 'idle') return null;

  return (
    <div role="status" aria-live="polite" className="flex shrink-0 items-center gap-2 text-xs text-neutral-500">
      {(status === 'running' || status === 'backoff') && (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span className="tabular-nums">
            {status === 'backoff' ? message : `Sorting ${Math.min(done, total)}/${total}`}
          </span>
          <Button variant="ghost" size="sm" onClick={onStop}>
            Stop
          </Button>
        </>
      )}
      {status === 'paused' && (
        <>
          <span>Sorting paused</span>
          <Button variant="ghost" size="sm" onClick={onResume}>
            Resume
          </Button>
        </>
      )}
      {status === 'error' && (
        <>
          <span className="max-w-48 truncate text-error-ink" title={message ?? undefined}>
            Sorting failed
          </span>
          <Button variant="ghost" size="sm" onClick={onResume}>
            Retry
          </Button>
        </>
      )}
    </div>
  );
}
