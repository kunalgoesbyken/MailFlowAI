import { ExternalLink, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ACTION_LABELS, runSuggestion } from '../actions';
import { DAY_MS, formatStamp } from '../format';
import { DIGEST_DAYS, DIGEST_LIMITS } from '../limits';
import { generateDigest, useInsightsStore } from '../store';
import type { InsightsSnapshot } from '../types';

const STALE_MS = DIGEST_DAYS * DAY_MS;

export function DigestCard({ snapshot, disabled }: { snapshot: InsightsSnapshot; disabled: boolean }) {
  const loading = useInsightsStore((state) => state.digestLoading);
  const error = useInsightsStore((state) => state.digestError);
  const { digest } = snapshot;
  const stale = digest !== null && (Date.now() - digest.generatedAt > STALE_MS || digest.basedOnFetchedAt !== snapshot.fetchedAt);

  return (
    <section aria-labelledby="insights-digest" className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="insights-digest" className="flex flex-1 items-center gap-2 text-sm font-medium">
          <Sparkles aria-hidden className="h-4 w-4 text-neutral-500" />
          Weekly digest
        </h3>
        <Button size="sm" variant={digest ? 'outline' : 'default'} disabled={loading || disabled} onClick={() => void generateDigest()}>
          {loading && <Loader2 className="animate-spin" />}
          {digest ? 'Write again' : 'Write weekly digest'}
        </Button>
      </div>

      {!digest && !loading && (
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          An AI-written summary of your last {DIGEST_DAYS} days with up to {DIGEST_LIMITS.suggestions} suggestions. It is written only when you ask, while
          MailFlow is open.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-error-ink">
          {error}
        </p>
      )}

      {digest && (
        <>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Written {formatStamp(digest.generatedAt)}
            {stale && ' from an older scan or over a week ago. Write it again for fresh numbers.'}
          </p>
          <p className="text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">{digest.summary}</p>
          {digest.suggestions.length > 0 && (
            <ol className="flex flex-col gap-2">
              {digest.suggestions.map((suggestion) => (
                <li
                  key={`${suggestion.kind}:${suggestion.senderEmail ?? ''}`}
                  className="flex flex-col items-start gap-1 rounded-md bg-neutral-50 px-3 py-2 dark:bg-neutral-900"
                >
                  <span className="text-sm">
                    <span className="block font-medium text-neutral-900 dark:text-neutral-100">{suggestion.title}</span>
                    <span className="block text-xs text-neutral-500 dark:text-neutral-400">{suggestion.reason}</span>
                  </span>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => runSuggestion(suggestion)}>
                    {ACTION_LABELS[suggestion.kind]}
                    {suggestion.kind === 'rule' && (
                      <>
                        <ExternalLink aria-hidden />
                        <span className="sr-only">(opens in a new tab)</span>
                      </>
                    )}
                  </Button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
