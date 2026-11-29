import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useAiGate } from '@/lib/ai-credits-store';
import { plural } from '@/lib/plural';
import { AiCost } from '@/features/assistant/AiCost';
import { TRIAGE_LIMITS } from '../categories';
import { useTriageStore } from '../store';

type TriageProgressProps = {
  pending: number;
  onStop: () => void;
  onRun: () => void;
};

function ProgressRow({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-9 items-center gap-2 border-t border-line-subtle px-4 text-xs text-ink-muted">
      {children}
    </div>
  );
}

export function TriageProgress({ pending, onStop, onRun }: TriageProgressProps) {
  const mode = useTriageStore((state) => state.mode);
  const status = useTriageStore((state) => state.status);
  const done = useTriageStore((state) => state.done);
  const total = useTriageStore((state) => state.total);
  const message = useTriageStore((state) => state.message);

  const aiGate = useAiGate();
  const batchSize = `${TRIAGE_LIMITS.maxBatch} emails`;

  if (status === 'idle') {
    if (mode !== 'on' || pending === 0) return null;
    return (
      <ProgressRow>
        <span className="tabular-nums">{plural(pending, 'email')} unsorted</span>
        <Button variant="outline" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={onRun}>
          Sort inbox
          <AiCost per={batchSize} />
        </Button>
      </ProgressRow>
    );
  }

  return (
    <ProgressRow>
      {(status === 'running' || status === 'backoff') && (
        <>
          <Spinner size="xs" />
          <span className="tabular-nums">{status === 'backoff' ? message : `Sorting ${Math.min(done, total)}/${total}`}</span>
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
            <AiCost per={batchSize} />
          </Button>
        </>
      )}
      {status === 'error' && (
        <>
          <span className="max-w-48 truncate text-error" title={message ?? undefined}>
            Sorting failed
          </span>
          <Button variant="ghost" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={onRun}>
            Retry
            <AiCost per={batchSize} />
          </Button>
        </>
      )}
    </ProgressRow>
  );
}
