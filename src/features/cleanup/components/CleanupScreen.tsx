import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { plural, pluralForm } from '@/lib/plural';
import type { BulkActionKind } from '../actions';
import type { CleanupTab } from '../store';
import type { Plan } from '../plan';
import { useCleanup } from '../useCleanup';
import { ColdPanel } from './ColdPanel';
import { FollowUpDialog } from './FollowUpDialog';
import { PlanDialog } from './PlanDialog';
import { SenderTable } from './SenderTable';

const SCAN_LIMIT_OPTIONS = [200, 500, 1000, 2000].map((limit) => ({ value: String(limit), label: String(limit) }));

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

  const selectTab = (value: string) => {
    const tab = TABS.find((entry) => entry.id === value);
    if (tab) cleanup.patch({ tab: tab.id });
  };

  const followUpCount = cleanup.followUp ? (cleanup.sendersByKey.get(cleanup.followUp.key)?.count ?? 0) : 0;

  return (
    <Tabs value={cleanup.tab} onValueChange={selectTab} className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-x-6 border-b border-line px-4">
        <h2 className="py-3 text-lg font-normal">Inbox cleanup</h2>
        <TabsList>
          {TABS.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="ml-auto flex flex-wrap items-center gap-2 py-2 text-sm">
          <span>Last</span>
          <Select
            aria-label="Number of emails to scan"
            value={String(cleanup.scanLimit)}
            disabled={scanning}
            onValueChange={(value) => cleanup.patch({ scanLimit: Number(value) })}
            options={SCAN_LIMIT_OPTIONS}
          />
          <span>emails</span>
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
        <div className="border-b border-line px-4 py-2 text-xs text-ink-muted">
          <Progress value={done} max={total} aria-label="Reading headers" className="mb-1" />
          Reading headers: {done} of {total || '...'}
          {cleanup.progress.failed > 0 && ` (${cleanup.progress.failed} failed)`}
        </div>
      )}

      {cleanup.phase === 'ready' && cleanup.failedCount > 0 && (
        <p className="border-b border-line px-4 py-1.5 text-xs text-ink-muted">
          {plural(cleanup.failedCount, 'email')} could not be read and {pluralForm(cleanup.failedCount, 'is', 'are')} not counted.
        </p>
      )}

      <div className="min-h-0 flex-1">
        {cleanup.phase === 'idle' && (
          <EmptyState title="Nothing scanned yet">
            Scan your latest inbox emails to see who sends the most, unsubscribe in bulk, and clear out cold email. Only headers are
            read, and nothing leaves your browser except Gmail requests.
          </EmptyState>
        )}
        {cleanup.phase !== 'idle' && (
          <>
            <TabsContent value="senders" className="h-full">
              <SenderTable
                senders={cleanup.senders}
                filters={cleanup.filters}
                sort={cleanup.sort}
                selected={cleanup.selectedSenders}
                selectedCount={cleanup.selectedSenderStats.length}
                unsubscribed={cleanup.unsubscribed}
                busy={cleanup.busy}
                onFiltersChange={(filters) => cleanup.patch({ filters })}
                onSortChange={(sort) => cleanup.patch({ sort })}
                onToggle={cleanup.toggleSender}
                onSelectAll={cleanup.setSelectedSenders}
                onAction={(kind: BulkActionKind) => openPlan(cleanup.planSelectedAction(kind))}
                onUnsubscribeSelected={() => openPlan(cleanup.planBulkUnsubscribe())}
                onUnsubscribe={cleanup.unsubscribeWithFollowUp}
              />
            </TabsContent>
            <TabsContent value="cold" className="h-full">
              <ColdPanel
                analyzed={cleanup.knownCorrespondents !== null}
                rows={cleanup.coldRows}
                selected={cleanup.selectedCold}
                archive={cleanup.archiveCold}
                busy={cleanup.busy}
                onAnalyze={cleanup.analyzeCold}
                onToggle={cleanup.toggleCold}
                onSelect={(ids) => cleanup.patch({ selectedCold: new Set(ids) })}
                onArchiveChange={(archiveCold) => cleanup.patch({ archiveCold })}
                onAskAi={cleanup.askAiAboutBorderline}
                onApply={() => openPlan(cleanup.planColdLabel())}
              />
            </TabsContent>
          </>
        )}
      </div>

      <PlanDialog plan={plan} onClose={() => setPlan(null)} />
      <FollowUpDialog
        followUp={cleanup.followUp}
        count={followUpCount}
        busy={cleanup.busy}
        onClose={() => cleanup.patch({ followUp: null })}
        planFor={(kind, key) => cleanup.planSenderAction(kind, [key])}
      />
    </Tabs>
  );
}
