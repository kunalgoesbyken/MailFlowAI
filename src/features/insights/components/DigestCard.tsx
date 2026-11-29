import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { AiCost } from '@/features/assistant/AiCost';
import { formatDateTime } from '@/lib/format';
import { DAY_MS } from '@/lib/time';
import { ACTION_LABELS, runSuggestion } from '../actions';
import { DIGEST_DAYS, DIGEST_LIMITS } from '../limits';
import { generateDigest, useInsightsStore } from '../store';
import type { InsightsSnapshot } from '../types';

const STALE_MS = DIGEST_DAYS * DAY_MS;

export function DigestCard({ snapshot, disabled }: { snapshot: InsightsSnapshot; disabled: boolean }) {
  const loading = useInsightsStore((state) => state.digestLoading);
  const error = useInsightsStore((state) => state.digestError);
  const aiGate = useCreditGate();
  const { digest } = snapshot;
  const stale = digest !== null && (Date.now() - digest.generatedAt > STALE_MS || digest.basedOnFetchedAt !== snapshot.fetchedAt);

  return (
    <Card role="region" aria-labelledby="insights-digest" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="insights-digest" className="flex-1 text-sm font-medium">
          Weekly digest
        </h3>
        <Button
          size="sm"
          variant={digest ? 'outline' : 'default'}
          loading={loading}
          disabled={disabled || aiGate.disabled}
          title={aiGate.title}
          onClick={() => void generateDigest()}
        >
          {digest ? 'Write again' : 'Write weekly digest'}
          <AiCost />
        </Button>
      </div>

      {!digest && !loading && (
        <p className="text-sm text-ink-muted">
          An AI-written summary of your last {DIGEST_DAYS} days with up to {DIGEST_LIMITS.suggestions} suggestions. It is written only when you ask, while
          MailFlow is open.
        </p>
      )}

      {error && (
        <Notice variant="error" className="rounded">
          {error}
        </Notice>
      )}

      {digest && (
        <>
          <p className="text-xs text-ink-muted">
            Written {formatDateTime(digest.generatedAt, 'medium')}
            {stale && ' from an older scan or over a week ago. Write it again for fresh numbers.'}
          </p>
          <p className="text-sm leading-relaxed text-ink">{digest.summary}</p>
          {digest.suggestions.length > 0 && (
            <ol className="flex flex-col gap-2">
              {digest.suggestions.map((suggestion) => (
                <li
                  key={`${suggestion.kind}:${suggestion.senderEmail ?? ''}`}
                  className="flex flex-col items-start gap-1 rounded bg-surface-muted px-3 py-2"
                >
                  <span className="text-sm">
                    <span className="block font-medium text-ink">{suggestion.title}</span>
                    <span className="block text-xs text-ink-muted">{suggestion.reason}</span>
                  </span>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => runSuggestion(suggestion)}>
                    {ACTION_LABELS[suggestion.kind]}
                  </Button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </Card>
  );
}
