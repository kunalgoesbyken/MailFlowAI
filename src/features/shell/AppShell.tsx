import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import { useAppStore } from '@/store';
import { cn } from '@/lib/utils';
import { InlineErrorBoundary } from '@/components/ErrorBoundary';
import { AccountSwitcher } from '@/features/accounts/components/AccountSwitcher';
import { CopilotSidebar } from '@/features/assistant/CopilotSidebar';
import { isDemoMode } from '@/features/demo/is-demo';
import { CatchUpRoot } from '@/features/catch-up/CatchUpRoot';
import { FlowRoot } from '@/features/flow/components/FlowRoot';
import { useMailboxSync } from '@/features/mail/useMailboxSync';
import { useVisibleEmails } from '@/features/mail/list/useVisibleEmails';
import { ReplyTrackingNotice } from '@/features/replies/components/ReplyTrackingNotice';
import { RulesRoot } from '@/features/rules/components/RulesRoot';
import { SearchModeBar } from '@/features/search/components/SearchModeBar';
import { TriageBar } from '@/features/triage/components/TriageBar';
import { useTriagePanelProps } from '@/features/triage/useTriagePanel';
import { AppHeader } from './AppHeader';
import { ComposeButton } from './ComposeButton';
import { MobileViewNav } from './MobileViewNav';
import { Sidebar } from './Sidebar';
import { ViewRouter } from './ViewRouter';
import { navView } from './nav';
import { useAppHotkeys } from './useAppHotkeys';
import { useAppHeaderOffset } from './useAppHeaderOffset';
import { useBackDismiss } from './useBackDismiss';
import { useCopilotPanel } from './useCopilotPanel';
import { useIsScrolled } from './useIsScrolled';
import { useLaunchAction } from './useLaunchAction';
import { useShellNav } from './useShellNav';

const Compose = dynamic(() => import('@/features/mail/compose/Compose').then((m) => m.Compose), { ssr: false });

export function AppShell() {
  const view = navView(useAppStore((state) => state.currentView));
  const hasOpenThread = useAppStore((state) => state.selectedEmailId !== null);
  const hasComposeDraft = useAppStore((state) => !!state.compose);
  const showComposeFab = useAppStore((state) => !state.selectedEmailId && !state.compose);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const visibleEmails = useVisibleEmails();
  const copilot = useCopilotPanel();
  const nav = useShellNav();
  const viewPanelProps = useTriagePanelProps();
  const shellRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  useAppHeaderOffset(shellRef, headerRef);
  const isScrolled = useIsScrolled(mainRef);
  useMailboxSync();
  useAppHotkeys(visibleEmails);
  useLaunchAction();

  const { closeOverlay } = nav;
  useEffect(() => closeOverlay(), [isSearchMode, closeOverlay]);

  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
  useBackDismiss(
    [
      { isOpen: hasOpenThread, close: () => setSelectedEmailId(null) },
      { isOpen: copilot.isOpen, close: copilot.close },
    ],
    nav.tier !== 'desktop'
  );

  const isMobile = nav.tier === 'mobile';
  const account = isDemoMode() ? null : <AccountSwitcher />;

  return (
    <div ref={shellRef} className="flex h-dvh overflow-hidden bg-canvas [container:shell/size]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:shadow-menu"
      >
        Skip to mail
      </a>

      {hasComposeDraft && <Compose />}

      <div className={cn('shrink-0', nav.tier === 'tablet' && 'w-rail')}>
        {nav.placement === 'overlay' && <div aria-hidden onClick={nav.closeOverlay} className="fixed inset-0 z-40 bg-scrim" />}
        <Sidebar
          placement={nav.placement}
          isRail={nav.isRail}
          navRef={nav.navRef}
          toggleMenu={nav.toggleMenu}
          closeOverlay={nav.closeOverlay}
          isMobile={isMobile}
        />
      </div>

      <div inert={nav.placement === 'overlay'} className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <AppHeader
          headerRef={headerRef}
          view={view}
          isMobile={isMobile}
          isCopilotOpen={copilot.isOpen}
          account={account}
          onToggleCopilot={copilot.toggle}
          onToggleMenu={nav.toggleMenu}
        />
        {isMobile && !hasOpenThread && <MobileViewNav isCopilotOpen={copilot.isOpen} onToggleCopilot={copilot.toggle} />}

        <div className={cn('flex min-h-main-min flex-1 md:pb-4 md:pr-4', showComposeFab && 'max-md:tall:pb-fab-clearance')}>
          <main ref={mainRef} id="main-content" tabIndex={-1} className="flex min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-surface md:rounded-2xl">
            {!hasOpenThread && <h1 className="sr-only">MailFlowAI</h1>}
            <ReplyTrackingNotice />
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
            className="fixed bottom-[calc(var(--spacing-fab-gap)+env(safe-area-inset-bottom))] right-[calc(var(--spacing-fab-gap)+env(safe-area-inset-right))] z-30 hidden px-4 max-narrow:w-fab max-narrow:px-0 max-narrow:[&>span]:sr-only max-md:tall:flex"
          />
        )}
      </div>

      <FlowRoot onOpenAssistant={copilot.open} />
      <RulesRoot />
      <CatchUpRoot />
    </div>
  );
}
