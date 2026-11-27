import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { BulkActionKind } from '../actions';
import type { CleanupTab } from '../store';
import { useCleanup, type Plan } from '../useCleanup';
import { ColdPanel } from './ColdPanel';
import { FollowUpDialog } from './FollowUpDialog';
import { PlanDialog } from './PlanDialog';
import { SenderTable } from './SenderTable';

const SCAN_LIMITS = [200, 500, 1000, 2000];

const TABS: { id: CleanupTab; label: string }[] = [
  { id: 'senders', label: 'Senders' },
  { id: 'cold', label: 'Cold email' },
];

export function CleanupScreen() {
  const cleanup = useCleanup();
  const [plan, setPlan] = useState<Plan | null>(null);
  const scanning = cleanup.phase === 'scanning';
  const { done, total } = cleanup.progress;

  const openPlan = (next: Plan | null) => next && setPlan(next);

  const followUpCount = cleanup.followUp
    ? (cleanup.allSenders.find((sender) => sender.email === cleanup.followUp?.email)?.count ?? 0)
    : 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
        <h2 className="text-sm font-semibold">Inbox cleanup</h2>
        <div role="tablist" className="flex gap-1">
          {TABS.map((tab) => (
            <Button
              key={tab.id}
              role="tab"
              aria-selected={cleanup.tab === tab.id}
              size="sm"
              variant={cleanup.tab === tab.id ? 'default' : 'ghost'}
              onClick={() => cleanup.patch({ tab: tab.id })}
            >
              {tab.label}
            </Button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5">
            Last
            <select
              className="h-9 rounded-md border border-neutral-200 bg-white px-2 dark:border-neutral-800 dark:bg-neutral-950"
              value={cleanup.scanLimit}
              disabled={scanning}
              onChange={(event) => cleanup.patch({ scanLimit: Number(event.target.value) })}
            >
              {SCAN_LIMITS.map((limit) => (
                <option key={limit} value={limit}>
                  {limit}
                </option>
              ))}
            </select>
            emails
          </label>
          {scanning ? (
            <Button variant="outline" onClick={cleanup.cancelScan}>
              Cancel
            </Button>
          ) : (
            <Button onClick={cleanup.startScan}>{cleanup.phase === 'ready' ? 'Rescan' : 'Scan inbox'}</Button>
          )}
        </div>
      </div>

      {scanning && (
        <div className="border-b border-neutral-200 px-4 py-2 text-xs text-neutral-500 dark:border-neutral-800">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            className="mb-1 h-1.5 overflow-hidden rounded bg-neutral-200 dark:bg-neutral-800"
          >
            <div
              className={cn('h-full bg-accent-600 transition-[width]')}
              style={{ width: total ? `${(done / total) * 100}%` : '0%' }}
            />
          </div>
          Reading headers: {done} of {total || '...'}
          {cleanup.progress.failed > 0 && ` (${cleanup.progress.failed} failed)`}
        </div>
      )}

      {cleanup.phase === 'ready' && cleanup.failedCount > 0 && (
        <p className="border-b border-neutral-200 px-4 py-1.5 text-xs text-neutral-500 dark:border-neutral-800">
          {cleanup.failedCount} emails could not be read and are not counted.
        </p>
      )}

      <div className="min-h-0 flex-1">
        {cleanup.phase === 'idle' ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-neutral-500">
            <p className="max-w-md">
              Scan your latest inbox emails to see who sends the most, unsubscribe in bulk, and clear out cold
              email. Only headers are read, and nothing leaves your browser except Gmail requests.
            </p>
          </div>
        ) : cleanup.tab === 'senders' ? (
          <SenderTable
            senders={cleanup.senders}
            filters={cleanup.filters}
            sort={cleanup.sort}
            selected={cleanup.selectedSenders}
            unsubscribed={cleanup.unsubscribed}
            busy={cleanup.busy}
            onFiltersChange={(filters) => cleanup.patch({ filters })}
            onSortChange={(sort) => cleanup.patch({ sort })}
            onToggle={cleanup.toggleSender}
            onSelectAll={cleanup.setSelectedSenders}
            onAction={(kind: BulkActionKind) =>
              openPlan(cleanup.planSenderAction(kind, [...cleanup.selectedSenders]))
            }
            onUnsubscribeSelected={() => openPlan(cleanup.planBulkUnsubscribe())}
            onUnsubscribe={cleanup.unsubscribeWithFollowUp}
          />
        ) : (
          <ColdPanel
            analyzed={cleanup.knownCorrespondents !== null}
            rows={cleanup.coldRows}
            selected={cleanup.selectedCold}
            archive={cleanup.archiveCold}
            busy={cleanup.busy}
            onAnalyze={cleanup.analyzeCold}
            onToggle={(id) => {
              const next = new Set(cleanup.selectedCold);
              if (!next.delete(id)) next.add(id);
              cleanup.patch({ selectedCold: next });
            }}
            onSelect={(ids) => cleanup.patch({ selectedCold: new Set(ids) })}
            onArchiveChange={(archiveCold) => cleanup.patch({ archiveCold })}
            onAskAi={cleanup.askAiAboutBorderline}
            onApply={() => openPlan(cleanup.planColdLabel())}
          />
        )}
      </div>

      <PlanDialog plan={plan} busy={cleanup.busy} onClose={() => setPlan(null)} />
      <FollowUpDialog
        followUp={cleanup.followUp}
        count={followUpCount}
        busy={cleanup.busy}
        onClose={() => cleanup.patch({ followUp: null })}
        planFor={(kind, email) => cleanup.planSenderAction(kind, [email])}
      />
    </div>
  );
}
