import { useMemo } from 'react';
import { UnderlineTab } from '@/components/ui/underline-tab';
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
  const { run, stop, pending } = useTriageRun();
  const inbox = useAppStore((state) => state.emails.inbox);
  const isVisible = useTriageTabsVisible();
  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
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

  const selectTab = (tab: TriageTab): void => {
    setActiveTab(tab);
    setSelectedEmailId(null);
  };

  return (
    <div className="border-b border-neutral-200 bg-surface dark:border-neutral-800">
      {mode === 'unset' && <TriageNotice />}
      <div className="flex items-center gap-2 pr-3">
        <div role="tablist" aria-label="Inbox categories" className="flex min-w-0 flex-1 overflow-x-auto">
          {tabs.map(({ tab, name, count }) => {
            const Icon = TAB_ICONS[tab];
            return (
              <UnderlineTab
                key={tab}
                id={triageTabId(tab)}
                aria-controls={TRIAGE_PANEL_ID}
                selected={activeTab === tab}
                onClick={() => selectTab(tab)}
                className="h-12 gap-3 md:h-14 md:min-w-32"
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                {name}
                {count !== null && <span className="text-xs font-normal tabular-nums text-neutral-600 dark:text-neutral-400">{count}</span>}
              </UnderlineTab>
            );
          })}
        </div>
        <TriageProgress pending={pending} onStop={stop} onRun={run} />
        <DigestDialog />
        <TriageSettings />
      </div>
    </div>
  );
}
