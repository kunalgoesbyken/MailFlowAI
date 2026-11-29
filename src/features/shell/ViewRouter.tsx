import type { ComponentType } from 'react';
import { isFolder, type Email, type Folder, type ViewType } from '@/types/email';
import { InlineErrorBoundary } from '@/components/ErrorBoundary';
import { CleanupScreen } from '@/features/cleanup/components/CleanupScreen';
import { SnoozedView } from '@/features/flow/components/SnoozedView';
import { WaitingView } from '@/features/flow/components/WaitingView';
import { InsightsView } from '@/features/insights/components/InsightsView';
import { MailboxView } from '@/features/mail/list/MailboxView';
import { AutomationsView } from '@/features/rules/components/AutomationsView';
import type { NavView } from './nav';

const PANELS: Record<Exclude<ViewType, Folder>, ComponentType> = {
  cleanup: CleanupScreen,
  waiting: WaitingView,
  snoozed: SnoozedView,
  insights: InsightsView,
  automations: AutomationsView,
};

export function ViewRouter({ view, visibleEmails }: { view: NavView; visibleEmails: Email[] }) {
  const Panel = isFolder(view.id) ? null : PANELS[view.id];
  return (
    <InlineErrorBoundary key={view.id} componentName={view.label}>
      {Panel ? <Panel /> : <MailboxView emails={visibleEmails} />}
    </InlineErrorBoundary>
  );
}
