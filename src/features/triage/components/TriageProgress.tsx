import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAiGate } from '@/lib/ai-credits-store';
import { plural } from '@/lib/plural';
import { useTriageStore } from '../store';

type TriageProgressProps = {
  pending: number;
  onStop: () => void;
  onRun: () => void;
};

export function TriageProgress({ pending, onStop, onRun }: TriageProgressProps) {
  const mode = useTriageStore((state) => state.mode);
  const status = useTriageStore((state) => state.status);
  const done = useTriageStore((state) => state.done);
  const total = useTriageStore((state) => state.total);
  const message = useTriageStore((state) => state.message);

  const aiGate = useAiGate();

  if (status === 'idle') {
    if (mode !== 'on' || pending === 0) return null;
    return (
      <div className="flex shrink-0 items-center gap-2 text-xs text-neutral-500">
        <span className="tabular-nums">{plural(pending, 'email')} unsorted</span>
        <Button variant="outline" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={onRun}>
          Sort inbox
        </Button>
      </div>
    );
  }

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
          <span>{message ?? 'Sorting paused'}</span>
          <Button variant="ghost" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={onRun}>
            Resume
          </Button>
        </>
      )}
      {status === 'error' && (
        <>
          <span className="max-w-48 truncate text-error-ink" title={message ?? undefined}>
            Sorting failed
          </span>
          <Button variant="ghost" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={onRun}>
            Retry
          </Button>
        </>
      )}
    </div>
  );
}
