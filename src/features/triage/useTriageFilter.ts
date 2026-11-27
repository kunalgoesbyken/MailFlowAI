import { useMemo } from 'react';
import type { Email } from '@/types/email';
import { filterByTab } from './selectors';
import { useTriageStore } from './store';

export const useTriageFilter = (emails: Email[], enabled: boolean): Email[] => {
  const mode = useTriageStore((state) => state.mode);
  const activeTab = useTriageStore((state) => state.activeTab);
  const labelIndex = useTriageStore((state) => state.labelIndex);

  return useMemo(
    () => (enabled && mode !== 'unset' ? filterByTab(emails, activeTab, labelIndex) : emails),
    [emails, enabled, mode, activeTab, labelIndex]
  );
};
