import { RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { formatCount, formatDateTime, formatShortDate } from '@/lib/format';
import { SAMPLE_SIZES } from '../limits';
import { cancelScan, setSampleSize, startScan, useInsightsStore } from '../store';
import type { InsightsSnapshot, ScanProgress } from '../types';

const SAMPLE_SIZE_OPTIONS = SAMPLE_SIZES.map((size) => ({ value: String(size), label: formatCount(size) }));

const progressText = ({ phase, done, total, failed }: ScanProgress): string => {
  if (phase === 'counting') return 'Reading mailbox counts';
  if (phase === 'listing') return `Listing messages: ${formatCount(done)} of up to ${formatCount(total)}`;
  const failures = failed > 0 ? `, ${formatCount(failed)} failed` : '';
  return `Reading headers: ${formatCount(done)} of ${formatCount(total)}${failures}`;
};

const coverageText = (snapshot: InsightsSnapshot, oldestMs: number | null): string => {
  const count = formatCount(snapshot.records.length);
  if (snapshot.complete) return `Complete: all ${count} messages in your mailbox, leaving out drafts, spam and trash.`;
  const since = oldestMs ? `, back to ${formatShortDate(oldestMs)}` : '';
  return `Sampled: based on your latest ${count} messages of about ${formatCount(snapshot.counts.mailboxTotal)}${since}.`;
};

function ScanProgressBar({ progress }: { progress: ScanProgress }) {
  const known = progress.phase !== 'counting' && progress.total > 0;
  const text = progressText(progress);

  return (
    <div className="flex flex-col gap-1">
      <Progress
        aria-label="Scan progress"
        aria-valuetext={text}
        value={known ? progress.done : 0}
        max={known ? progress.total : 1}
      />
      <p className="text-xs text-ink-muted">{text}</p>
    </div>
  );
}

export function ScanBar({ oldestMs }: { oldestMs: number | null }) {
  const scan = useInsightsStore((state) => state.scan);
  const snapshot = useInsightsStore((state) => state.snapshot);
  const sampleSize = useInsightsStore((state) => state.sampleSize);
  const scanning = scan.status === 'scanning';

  return (
    <div className="flex flex-col gap-2 border-b border-line px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 text-lg font-normal">Insights</h2>
        <div className="flex items-center gap-1.5 text-xs text-ink-muted">
          <span>Scan the last</span>
          <Select
            aria-label="Number of messages to scan"
            value={String(sampleSize)}
            disabled={scanning}
            onValueChange={(value) => setSampleSize(Number(value))}
            options={SAMPLE_SIZE_OPTIONS}
            className="h-8 text-xs"
          />
          <span>messages</span>
        </div>
        {scanning ? (
          <Button size="sm" variant="outline" onClick={cancelScan}>
            <X />
            Cancel
          </Button>
        ) : (
          <Button size="sm" variant={snapshot ? 'outline' : 'default'} loading={scan.status === 'loading'} onClick={() => void startScan()}>
            {scan.status !== 'loading' && <RefreshCw />}
            {snapshot ? 'Rescan' : 'Scan mailbox'}
          </Button>
        )}
      </div>

      {scan.status === 'scanning' && <ScanProgressBar progress={scan.progress} />}

      {snapshot && (
        <p className="text-xs text-ink-muted">
          {coverageText(snapshot, oldestMs)}
          {snapshot.failed > 0 && ` ${formatCount(snapshot.failed)} could not be read and are left out.`} As of{' '}
          {formatDateTime(snapshot.fetchedAt, 'medium')}, saved in this browser. Numbers change only when you rescan.
        </p>
      )}
    </div>
  );
}
