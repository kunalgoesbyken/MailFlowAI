import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import { TRIAGE_CATEGORIES, TRIAGE_META } from '../categories';
import { countByCategory } from '../selectors';
import { useTriageStore, type TriageTab } from '../store';
import { useAutoTriage } from '../useAutoTriage';
import { DigestDialog } from './DigestDialog';
import { TriageNotice } from './TriageNotice';
import { TriageProgress } from './TriageProgress';
import { TriageSettings } from './TriageSettings';

type TabEntry = { tab: TriageTab; name: string; count: number | null };

export function TriageBar() {
  const { resume, stop } = useAutoTriage();
  const inbox = useAppStore((state) => state.emails.inbox);
  const currentView = useAppStore((state) => state.currentView);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
  const mode = useTriageStore((state) => state.mode);
  const hydrated = useTriageStore((state) => state.hydrated);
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

  if (!hydrated || currentView !== 'inbox' || isSearchMode) return null;

  const selectTab = (tab: TriageTab): void => {
    setActiveTab(tab);
    setSelectedEmailId(null);
  };

  return (
    <div className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      {mode === 'unset' && <TriageNotice />}
      <div className="flex items-center gap-2 px-3 py-1.5">
        <div role="tablist" aria-label="Inbox categories" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {tabs.map(({ tab, name, count }) => (
            <button
              key={tab}
              role="tab"
              type="button"
              aria-selected={activeTab === tab}
              onClick={() => selectTab(tab)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-sm',
                activeTab === tab
                  ? 'bg-neutral-100 font-medium dark:bg-neutral-800'
                  : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900'
              )}
            >
              {name}
              {count !== null && <span className="text-xs tabular-nums text-neutral-500">{count}</span>}
            </button>
          ))}
        </div>
        <TriageProgress onStop={stop} onResume={resume} />
        <DigestDialog />
        <TriageSettings />
      </div>
    </div>
  );
}
