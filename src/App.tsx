import { useEffect, useCallback, useState, useMemo } from 'react';
import { useAppStore } from '@/store';
import { refreshFolder, useEmails } from '@/hooks/useEmails';
import { useBootstrapAuth } from '@/hooks/useBootstrapAuth';
import { useViewSync } from '@/hooks/useViewSync';
import { useEmailHandlers } from '@/hooks/useEmailHandlers';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { isFolder, type Email } from '@/types/email';
import { Sidebar } from '@/components/Sidebar';
import { EmailList } from '@/components/EmailList';
import { EmailDetail } from '@/components/EmailDetail';
import { Compose } from '@/components/Compose';
import { LoadingScreen } from '@/components/LoadingScreen';
import { ErrorScreen } from '@/components/ErrorScreen';
import { AppHeader } from '@/components/AppHeader';
import { ThemeProvider } from '@/components/theme-provider';
import { CopilotSidebar } from '@/components/CopilotSidebar';
import { InlineErrorBoundary } from '@/components/ErrorBoundary';
import { CleanupScreen } from '@/features/cleanup/components/CleanupScreen';
import { isWithinRange, cn } from '@/lib/utils';
import { TriageBar } from '@/features/triage/components/TriageBar';
import { useTriageFilter } from '@/features/triage/useTriageFilter';
import { FlowRoot } from '@/features/flow/components/FlowRoot';
import { FlowViewPanel, isFlowView } from '@/features/flow/components/FlowViewPanel';
import { useFlowStore } from '@/features/flow/flow-store';
import { requestSnooze } from '@/features/flow/selection';
import { isDemoMode } from '@/features/demo/is-demo';

import { DemoBanner } from '@/features/demo/components/DemoBanner';

import { InsightsView } from '@/features/insights/components/InsightsView';

import { useInsightsCommands } from '@/features/insights/useInsightsCommands';

import { AutomationsView } from '@/features/rules/components/AutomationsView';

import { RulesRoot } from '@/features/rules/components/RulesRoot';

import { SearchModeBar } from '@/features/search/components/SearchModeBar';

import { MobileTabBar } from '@/features/pwa/components/MobileTabBar';

import { isDesktopViewport } from '@/features/pwa/viewport';

import { useInboxCache } from '@/features/offline/useInboxCache';

import { OfflineNotice } from '@/features/offline/OfflineNotice';


function AppContent() {
  const {
    currentView,
    selectedEmailId,
    emails,
    setCurrentView,
    setSelectedEmailId,
    compose,
    getCurrentFilters,
    isAuthenticated,
    search,
    sortOrder,
    setSortOrder,
    setFilters,
  } = useAppStore();

  const {
    starEmail,
    archiveEmail,
    deleteEmail,
    markAsRead,
    pagination,
    loadMore,
  } = useEmails();

  const {
    handleSelectEmail,
    handleCompose,
    handleReply,
    handleForward,
    handleSendEmail,
    handleCloseCompose,
  } = useEmailHandlers();

  const [isCopilotOpen, setIsCopilotOpen] = useState(true);
  useEffect(() => {
    if (!isDesktopViewport()) setIsCopilotOpen(false);
  }, []);
  useInboxCache();
  const [copilotWidth, setCopilotWidth] = useState(340);
  const [isSyncing, setIsSyncing] = useState(false);

  const composeInitialData = useMemo(() => ({
    to: compose.to,
    subject: compose.subject,
    body: compose.body,
    cc: compose.cc,
    bcc: compose.bcc,
    isAIComposed: compose.isAIComposed,
  }), [compose.to, compose.subject, compose.body, compose.cc, compose.bcc, compose.isAIComposed]);

  const sync = useCallback(async () => {
    setIsSyncing(true);
    try {
      if (isFolder(currentView)) await refreshFolder(currentView);
    } finally {
      setIsSyncing(false);
    }
  }, [currentView]);

  const bootstrap = useBootstrapAuth();

  useViewSync();

  useInsightsCommands();

  const currentFilters = getCurrentFilters();

  const currentEmailList = useMemo(() => {
    if (search.isSearchMode) {
      return search.results;
    }

    const emailList = currentView === 'inbox' ? emails.inbox :
      currentView === 'sent' ? emails.sent : [];

    if (!currentFilters || Object.keys(currentFilters).length === 0) {
      return emailList;
    }

    return emailList.filter((email: Email) => {
      if (currentFilters.query) {
        const query = currentFilters.query.toLowerCase();
        const subjectMatch = email.subject?.toLowerCase().includes(query) ?? false;
        const bodyMatch = email.body?.toLowerCase().includes(query) ?? false;
        const fromMatch = email.from.email?.toLowerCase().includes(query) ?? false;
        const fromNameMatch = email.from.name?.toLowerCase().includes(query) ?? false;
        if (!subjectMatch && !bodyMatch && !fromMatch && !fromNameMatch) {
          return false;
        }
      }

      if (currentFilters.sender) {
        const sender = currentFilters.sender.toLowerCase();
        const matchesEmail = email.from.email?.toLowerCase().includes(sender) ?? false;
        const matchesName = email.from.name?.toLowerCase().includes(sender) ?? false;
        if (!matchesEmail && !matchesName) {
          return false;
        }
      }

      if (currentFilters.isUnread !== undefined && email.isUnread !== currentFilters.isUnread) {
        return false;
      }

      if (currentFilters.dateFrom || currentFilters.dateTo) {
        if (!isWithinRange(email.date, currentFilters.dateFrom, currentFilters.dateTo)) {
          return false;
        }
      }

      return true;
    });
  }, [currentView, emails, currentFilters, search.isSearchMode, search.results]);

  const tabbedEmailList = useTriageFilter(currentEmailList, currentView === 'inbox' && !search.isSearchMode);

  const sortedEmailList = useMemo(() => {
    const list = [...tabbedEmailList];
    switch (sortOrder) {
      case 'oldest':
        return list.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      case 'sender-asc':
        return list.sort((a, b) => (a.from.name || a.from.email).localeCompare(b.from.name || b.from.email));
      case 'subject-asc':
        return list.sort((a, b) => a.subject.localeCompare(b.subject));
      case 'newest':
      default:
        return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }
  }, [tabbedEmailList, sortOrder]);

  const currentPagination = isFolder(currentView) && !search.isSearchMode ? pagination[currentView] : undefined;

  const handleLoadMore = useCallback(() => {
    if (isFolder(currentView)) void loadMore(currentView);
  }, [currentView, loadMore]);

  const selectedEmail = sortedEmailList.find((e: Email) => e.id === selectedEmailId) || null;

  const handleBackToList = useCallback(() => setSelectedEmailId(null), [setSelectedEmailId]);

  const handleMarkUnread = useCallback((emailId: string) => markAsRead(emailId, false), [markAsRead]);

  const handleToggleRead = useCallback(
    (emailId: string, isUnread: boolean) => markAsRead(emailId, isUnread),
    [markAsRead]
  );

  const toggleOverlay = useFlowStore((state) => state.toggleOverlay);

  useKeyboardShortcuts({
    emails: sortedEmailList,
    selectedEmailId,
    onSelectEmail: handleSelectEmail,
    onBack: handleBackToList,
    onCompose: handleCompose,
    onReply: handleReply,
    onForward: handleForward,
    onStar: starEmail,
    onArchive: archiveEmail,
    onDelete: deleteEmail,
    onMarkUnread: handleMarkUnread,
    onSnooze: requestSnooze,
    onTogglePalette: () => toggleOverlay('palette'),
    onShowHelp: () => toggleOverlay('help'),
  });

  const unreadCount = emails.inbox.filter((e: Email) => e.isUnread).length;

  if (bootstrap.status === 'initializing' && !isAuthenticated) {
    return <LoadingScreen />;
  }

  if (bootstrap.status === 'failed' && !isAuthenticated) {
    return <ErrorScreen error={bootstrap.error.message} onRetry={bootstrap.retry} />;
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-neutral-50 dark:bg-neutral-950">
      <Sidebar
        currentView={currentView}
        onViewChange={setCurrentView}
        onCompose={handleCompose}
        unreadCount={unreadCount}
        isAuthenticated={isAuthenticated}
      />

      <main
        id="main-content"
        className={cn('flex min-w-0 flex-1 flex-col overflow-hidden', isCopilotOpen && 'lg:mr-[var(--copilot-width)]')}
        style={{ '--copilot-width': `${copilotWidth}px` } as React.CSSProperties}
      >
        {isDemoMode() && <DemoBanner />}
        <AppHeader
          currentView={currentView}
          isCopilotOpen={isCopilotOpen}
          isSyncing={isSyncing}
          onToggleCopilot={() => setIsCopilotOpen((open) => !open)}
          onSync={sync}
          filters={currentFilters}
          onFiltersChange={setFilters}
          sortOrder={sortOrder}
          onSortChange={setSortOrder}
        />

        <OfflineNotice />
        <TriageBar />
        <SearchModeBar />

        <div className="min-h-0 flex-1 bg-white dark:bg-neutral-950">
          <InlineErrorBoundary componentName={currentView === 'cleanup' ? 'Cleanup' : 'EmailDetail'}>
            {isFlowView(currentView) ? (
              <FlowViewPanel view={currentView} />
            ) : currentView === 'automations' ? (
              <AutomationsView />
            ) : currentView === 'cleanup' ? (
              <CleanupScreen />
            ) : currentView === 'insights' ? (
              <InsightsView />
            ) : selectedEmail ? (
              <EmailDetail
                email={selectedEmail}
                onBack={handleBackToList}
                onReply={handleReply}
                onForward={handleForward}
              />
            ) : (
              <EmailList
                emails={sortedEmailList}
                selectedId={selectedEmailId}
                onSelectEmail={handleSelectEmail}
                onStar={starEmail}
                onArchive={archiveEmail}
                onDelete={deleteEmail}
                onToggleRead={handleToggleRead}
                pagination={currentPagination}
                onLoadMore={handleLoadMore}
              />
            )}
          </InlineErrorBoundary>
        </div>

        <MobileTabBar
          currentView={currentView}
          onViewChange={setCurrentView}
          onCompose={handleCompose}
          unreadCount={unreadCount}
        />
      </main>

      <InlineErrorBoundary componentName="CopilotSidebar">
        <CopilotSidebar
          isOpen={isCopilotOpen}
          onClose={() => setIsCopilotOpen(false)}
          width={copilotWidth}
          onWidthChange={setCopilotWidth}
        />
      </InlineErrorBoundary>

      <Compose
        isOpen={compose.isOpen}
        onClose={handleCloseCompose}
        onSend={handleSendEmail}
        initialData={composeInitialData}
      />

      <FlowRoot
        onSelectEmail={handleSelectEmail}
        onCompose={handleCompose}
        onReply={handleReply}
        onForward={handleForward}
        onStar={starEmail}
        onArchive={archiveEmail}
        onMarkRead={markAsRead}
        onOpenAssistant={() => setIsCopilotOpen(true)}
      />

      <RulesRoot />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;
