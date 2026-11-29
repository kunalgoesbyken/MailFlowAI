import type { HTMLAttributes } from 'react';
import { useAppStore } from '@/store';
import { useTriageStore, type TriageTab } from './store';

export const TRIAGE_PANEL_ID = 'triage-panel';

export const triageTabId = (tab: TriageTab): string => `triage-tab-${tab}`;

export function useTriageTabsVisible(): boolean {
  const hydrated = useTriageStore((state) => state.hydrated);
  const currentView = useAppStore((state) => state.currentView);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  return hydrated && currentView === 'inbox' && !isSearchMode;
}

export function useTriagePanelProps(): HTMLAttributes<HTMLElement> {
  const isVisible = useTriageTabsVisible();
  const activeTab = useTriageStore((state) => state.activeTab);
  if (!isVisible) return {};
  return { role: 'tabpanel', id: TRIAGE_PANEL_ID, 'aria-labelledby': triageTabId(activeTab) };
}
