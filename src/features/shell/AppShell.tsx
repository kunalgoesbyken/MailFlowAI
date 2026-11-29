import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { useAppStore } from '@/store';
import { cn } from '@/lib/utils';
import { InlineErrorBoundary } from '@/components/ErrorBoundary';
import { AccountSwitcher } from '@/features/accounts/components/AccountSwitcher';
import { CopilotSidebar } from '@/features/assistant/CopilotSidebar';
import { DemoBanner } from '@/features/demo/components/DemoBanner';
import { isDemoMode } from '@/features/demo/is-demo';
import { FlowRoot } from '@/features/flow/components/FlowRoot';
import { Compose } from '@/features/mail/compose/Compose';
import { useMailboxSync } from '@/features/mail/useMailboxSync';
import { useVisibleEmails } from '@/features/mail/list/useVisibleEmails';
import { OfflineNotice } from '@/features/offline/OfflineNotice';
import { RulesRoot } from '@/features/rules/components/RulesRoot';
import { SearchModeBar } from '@/features/search/components/SearchModeBar';
import { TriageBar } from '@/features/triage/components/TriageBar';
import { useTriagePanelProps } from '@/features/triage/useTriagePanel';
import { AppHeader } from './AppHeader';
import { ComposeButton } from './ComposeButton';
import { Sidebar } from './Sidebar';
import { ViewRouter } from './ViewRouter';
import { navView } from './nav';
import { useAppHotkeys } from './useAppHotkeys';
import { useCopilotPanel } from './useCopilotPanel';
import { useIsScrolled } from './useIsScrolled';
import { useShellNav } from './useShellNav';

export function AppShell() {
  const view = navView(useAppStore((state) => state.currentView));
  const hasOpenThread = useAppStore((state) => state.selectedEmailId !== null);
  const showComposeFab = useAppStore((state) => !state.selectedEmailId && !state.compose);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const visibleEmails = useVisibleEmails();
  const copilot = useCopilotPanel();
  const nav = useShellNav();
  const viewPanelProps = useTriagePanelProps();
  const mainRef = useRef<HTMLElement>(null);
  const isScrolled = useIsScrolled(mainRef);
  useMailboxSync();
  useAppHotkeys(visibleEmails);

  const { closeOverlay } = nav;
  useEffect(() => closeOverlay(), [isSearchMode, closeOverlay]);

  const isMobile = nav.tier === 'mobile';
  const account = isDemoMode() ? null : <AccountSwitcher />;

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:shadow-menu"
      >
        Skip to mail
      </a>

      <div className={cn('shrink-0', nav.tier === 'tablet' && 'w-[72px]')}>
        {nav.placement === 'overlay' && <div aria-hidden onClick={nav.closeOverlay} className="fixed inset-0 z-40 bg-scrim" />}
        <Sidebar
          placement={nav.placement}
          isRail={nav.isRail}
          navRef={nav.navRef}
          toggleMenu={nav.toggleMenu}
          closeOverlay={nav.closeOverlay}
          account={isMobile ? account : null}
        />
      </div>

      <div inert={nav.placement === 'overlay'} className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <DemoBanner />
        <OfflineNotice />
        <AppHeader
          view={view}
          isMobile={isMobile}
          isCopilotOpen={copilot.isOpen}
          account={account}
          onToggleCopilot={copilot.toggle}
          onToggleMenu={nav.toggleMenu}
        />

        <div className="flex min-h-main-min flex-1 md:pb-4 md:pr-4">
          <main ref={mainRef} id="main-content" tabIndex={-1} className="flex min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-surface md:rounded-2xl">
            {!hasOpenThread && <h1 className="sr-only">MailFlowAI</h1>}
            <TriageBar />
            <SearchModeBar />
            <div className="min-h-list-min flex-1" {...viewPanelProps}>
              <ViewRouter view={view} visibleEmails={visibleEmails} />
            </div>
          </main>

          <div
            className={cn(copilot.isOpen && 'lg:ml-4 lg:w-[var(--copilot-width)] lg:shrink-0')}
            style={{ '--copilot-width': `${copilot.width}px` } as CSSProperties}
          >
            <InlineErrorBoundary componentName="Assistant">
              <CopilotSidebar isOpen={copilot.isOpen} onClose={copilot.close} width={copilot.width} onWidthChange={copilot.setWidth} />
            </InlineErrorBoundary>
          </div>
        </div>

        {showComposeFab && (
          <ComposeButton
            isCompact={isScrolled}
            className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-30 px-4 max-narrow:w-14 max-narrow:px-0 max-narrow:[&>span]:sr-only md:hidden"
          />
        )}
      </div>

      <Compose />
      <FlowRoot onOpenAssistant={copilot.open} />
      <RulesRoot />
    </div>
  );
}
