import { useMemo } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import { TRIAGE_CATEGORIES, TRIAGE_META } from '../categories';
import { countByCategory } from '../selectors';
import { useTriageStore, type TriageTab } from '../store';
import { useTriageRun } from '../useTriageRun';
import { TRIAGE_PANEL_ID, triageTabId, useTriageTabsVisible } from '../useTriagePanel';
import { DigestDialog } from './DigestDialog';
import { TriageNotice } from './TriageNotice';
import { TriageProgress } from './TriageProgress';
import { TriageSettings } from './TriageSettings';
import { TAB_ICONS } from './tab-icons';

type TabEntry = { tab: TriageTab; name: string; count: number | null };

export function TriageBar() {
  const { run, stop, pending, aiPending } = useTriageRun();
  const inbox = useAppStore((state) => state.emails.inbox);
  const isVisible = useTriageTabsVisible();
  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
  const hasOpenThread = useAppStore((state) => state.selectedEmailId !== null);
  const mode = useTriageStore((state) => state.mode);
  const activeTab = useTriageStore((state) => state.activeTab);
  const labelIndex = useTriageStore((state) => state.labelIndex);
  const setActiveTab = useTriageStore((state) => state.setActiveTab);

  const tabs = useMemo((): TabEntry[] => {
    const counts = countByCategory(inbox, labelIndex);
    const categories = TRIAGE_CATEGORIES.filter((category) => counts.has(category) || category === activeTab).map(
      (category): TabEntry => ({
        tab: category,
        name: TRIAGE_META[category].tabName,
        count: counts.get(category) ?? 0,
      })
    );
    return [{ tab: 'all', name: 'All', count: null }, ...categories];
  }, [inbox, labelIndex, activeTab]);

  if (!isVisible) return null;

  const selectTab = (value: string): void => {
    const entry = tabs.find(({ tab }) => tab === value);
    if (!entry) return;
    setActiveTab(entry.tab);
    setSelectedEmailId(null);
  };

  return (
    <div className={cn('border-b border-line bg-surface', hasOpenThread && 'hidden')}>
      {mode === 'unset' && <TriageNotice />}
      <div className="flex items-center gap-2 pr-3">
        <Tabs value={activeTab} onValueChange={selectTab} className="min-w-0 flex-1">
          <TabsList aria-label="Inbox categories" className="overflow-x-auto">
            {tabs.map(({ tab, name, count }) => {
              const Icon = TAB_ICONS[tab];
              return (
                <TabsTrigger
                  key={tab}
                  value={tab}
                  id={triageTabId(tab)}
                  aria-controls={TRIAGE_PANEL_ID}
                  className="h-12 gap-3 md:h-14 md:min-w-32"
                >
                  <Icon className="size-5 shrink-0" aria-hidden />
                  {name}
                  {count !== null && <span className="text-xs font-normal tabular-nums text-ink-muted">{count}</span>}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
        <DigestDialog />
        <TriageSettings />
      </div>
      <TriageProgress pending={pending} aiPending={aiPending} onStop={stop} onRun={run} />
    </div>
  );
}
