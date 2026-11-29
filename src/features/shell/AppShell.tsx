import type { CSSProperties } from 'react';
import { useAppStore } from '@/store';
import { cn } from '@/lib/utils';
import { InlineErrorBoundary } from '@/components/ErrorBoundary';
import { CopilotSidebar } from '@/features/assistant/CopilotSidebar';
import { DemoBanner } from '@/features/demo/components/DemoBanner';
import { FlowRoot } from '@/features/flow/components/FlowRoot';
import { Compose } from '@/features/mail/compose/Compose';
import { useMailboxSync } from '@/features/mail/useMailboxSync';
import { useVisibleEmails } from '@/features/mail/list/useVisibleEmails';
import { OfflineNotice } from '@/features/offline/OfflineNotice';
import { RulesRoot } from '@/features/rules/components/RulesRoot';
import { SearchModeBar } from '@/features/search/components/SearchModeBar';
import { TriageBar } from '@/features/triage/components/TriageBar';
import { AppHeader } from './AppHeader';
import { MobileTabBar } from './MobileTabBar';
import { Sidebar } from './Sidebar';
import { ViewRouter } from './ViewRouter';
import { navView } from './views';
import { useAppHotkeys } from './useAppHotkeys';
import { useCopilotPanel } from './useCopilotPanel';

export function AppShell() {
  const view = navView(useAppStore((state) => state.currentView));
  const visibleEmails = useVisibleEmails();
  const copilot = useCopilotPanel();
  const { isSyncing, sync } = useMailboxSync();
  useAppHotkeys(visibleEmails);

  return (
    <div className="flex h-dvh overflow-hidden bg-surface-muted">
      <Sidebar />

      <main
        id="main-content"
        className={cn('flex min-w-0 flex-1 flex-col overflow-hidden', copilot.isOpen && 'lg:mr-[var(--copilot-width)]')}
        style={{ '--copilot-width': `${copilot.width}px` } as CSSProperties}
      >
        <DemoBanner />
        <AppHeader
          showFilterBar={view.showsFilterBar}
          isCopilotOpen={copilot.isOpen}
          isSyncing={isSyncing}
          onToggleCopilot={copilot.toggle}
          onSync={sync}
        />
        <OfflineNotice />
        <TriageBar />
        <SearchModeBar />

        <div className="min-h-0 flex-1 bg-surface">
          <ViewRouter view={view} visibleEmails={visibleEmails} />
        </div>

        <MobileTabBar />
      </main>

      <InlineErrorBoundary componentName="Assistant">
        <CopilotSidebar isOpen={copilot.isOpen} onClose={copilot.close} width={copilot.width} onWidthChange={copilot.setWidth} />
      </InlineErrorBoundary>

      <Compose />
      <FlowRoot onOpenAssistant={copilot.open} />
      <RulesRoot />
    </div>
  );
}
