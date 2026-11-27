import { Loader2, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCount, formatDay, formatStamp } from '../format';
import { SAMPLE_SIZES } from '../limits';
import { cancelScan, setSampleSize, startScan, useInsightsStore } from '../store';
import type { InsightsSnapshot, ScanProgress } from '../types';

const PERCENT = 100;

const progressText = ({ phase, done, total, failed }: ScanProgress): string => {
  if (phase === 'counting') return 'Reading mailbox counts';
  if (phase === 'listing') return `Listing messages: ${formatCount(done)} of up to ${formatCount(total)}`;
  const failures = failed > 0 ? `, ${formatCount(failed)} failed` : '';
  return `Reading headers: ${formatCount(done)} of ${formatCount(total)}${failures}`;
};

export const coverageText = (snapshot: InsightsSnapshot, oldestMs: number | null): string => {
  const count = formatCount(snapshot.records.length);
  if (snapshot.complete) return `Complete: all ${count} messages in your mailbox, leaving out drafts, spam and trash.`;
  const since = oldestMs ? `, back to ${formatDay(oldestMs)}` : '';
  return `Sampled: based on your latest ${count} messages of about ${formatCount(snapshot.counts.mailboxTotal)}${since}.`;
};

function ScanProgressBar({ progress }: { progress: ScanProgress }) {
  const known = progress.phase !== 'counting' && progress.total > 0;
  const value = known ? Math.min(PERCENT, Math.round((progress.done / progress.total) * PERCENT)) : 0;

  return (
    <div className="flex flex-col gap-1">
      <div
        role="progressbar"
        aria-label="Scan progress"
        aria-valuemin={0}
        aria-valuemax={PERCENT}
        aria-valuenow={known ? value : undefined}
        aria-valuetext={progressText(progress)}
        className="h-1.5 w-full overflow-hidden rounded-full bg-[#cce3fd] dark:bg-[#0e3d7e]"
      >
        <div className="h-full rounded-full bg-[#257de0] transition-[width] dark:bg-[#338ced]" style={{ width: `${value}%` }} />
      </div>
      <p className="text-xs text-neutral-500 dark:text-neutral-400">{progressText(progress)}</p>
    </div>
  );
}

export function ScanBar({ oldestMs }: { oldestMs: number | null }) {
  const status = useInsightsStore((state) => state.status);
  const progress = useInsightsStore((state) => state.progress);
  const snapshot = useInsightsStore((state) => state.snapshot);
  const sampleSize = useInsightsStore((state) => state.sampleSize);
  const scanning = status === 'scanning';

  return (
    <div className="flex flex-col gap-2 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 text-base font-semibold">Insights</h2>
        <label className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
          Messages to read
          <select
            value={sampleSize}
            disabled={scanning}
            onChange={(event) => setSampleSize(Number(event.target.value))}
            className="rounded-md border border-neutral-200 bg-white px-1.5 py-1 text-xs text-neutral-900 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100"
          >
            {SAMPLE_SIZES.map((size) => (
              <option key={size} value={size}>
                {formatCount(size)}
              </option>
            ))}
          </select>
        </label>
        {scanning ? (
          <Button size="sm" variant="outline" onClick={cancelScan}>
            <X />
            Cancel
          </Button>
        ) : (
          <Button size="sm" variant={snapshot ? 'outline' : 'default'} disabled={status === 'loading'} onClick={() => void startScan()}>
            {status === 'loading' ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {snapshot ? 'Rescan' : 'Scan mailbox'}
          </Button>
        )}
      </div>

      {scanning && progress && <ScanProgressBar progress={progress} />}

      {snapshot && (
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          {coverageText(snapshot, oldestMs)}
          {snapshot.failed > 0 && ` ${formatCount(snapshot.failed)} could not be read and are left out.`} As of{' '}
          {formatStamp(snapshot.fetchedAt)}, saved in this browser. Numbers change only when you rescan.
        </p>
      )}
    </div>
  );
}
