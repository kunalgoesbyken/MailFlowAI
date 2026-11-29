import { useEffect } from 'react';
import { useAppStore } from '@/store';
import { getAccount } from '@/features/flow/account';
import { registerCommands } from '@/features/flow/commands';
import { generateDigest, startScan, useInsightsStore } from './store';

const openInsights = (): void => useAppStore.getState().setCurrentView('insights');

const isIdle = (): boolean => getAccount() !== null && useInsightsStore.getState().scan.status === 'idle';

export function useInsightsCommands(): void {
  useEffect(
    () =>
      registerCommands([
        {
          id: 'go-insights',
          title: 'Go to Insights',
          group: 'Go to',
          keywords: ['analytics', 'stats', 'statistics', 'report'],
          run: openInsights,
        },
        {
          id: 'insights-rescan',
          title: 'Insights: Rescan mailbox',
          group: 'Insights',
          keywords: ['refresh', 'analytics'],
          isAvailable: isIdle,
          run: () => {
            openInsights();
            void startScan();
          },
        },
        {
          id: 'insights-digest',
          title: 'Insights: Write weekly digest',
          group: 'Insights',
          keywords: ['summary', 'ai', 'report'],
          isAvailable: () => isIdle() && useInsightsStore.getState().snapshot !== null && !useInsightsStore.getState().digestLoading,
          run: () => {
            openInsights();
            void generateDigest();
          },
        },
      ]),
    []
  );
}
