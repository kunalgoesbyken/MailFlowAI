import type { ComponentType } from 'react';
import dynamic from 'next/dynamic';
import { isFolder, type Email, type Folder, type ViewType } from '@/types/email';
import { InlineErrorBoundary } from '@/components/ErrorBoundary';
import { PanelLoading } from '@/components/PanelLoading';
import { MailboxView } from '@/features/mail/list/MailboxView';
import type { NavView } from './nav';

const PANELS: Record<Exclude<ViewType, Folder>, ComponentType> = {
  cleanup: dynamic(() => import('@/features/cleanup/components/CleanupScreen').then((m) => m.CleanupScreen), { ssr: false, loading: PanelLoading }),
  waiting: dynamic(() => import('@/features/flow/components/WaitingView').then((m) => m.WaitingView), { ssr: false, loading: PanelLoading }),
  snoozed: dynamic(() => import('@/features/flow/components/SnoozedView').then((m) => m.SnoozedView), { ssr: false, loading: PanelLoading }),
  insights: dynamic(() => import('@/features/insights/components/InsightsView').then((m) => m.InsightsView), { ssr: false, loading: PanelLoading }),
  automations: dynamic(() => import('@/features/rules/components/AutomationsView').then((m) => m.AutomationsView), { ssr: false, loading: PanelLoading }),
};

export function ViewRouter({ view, visibleEmails }: { view: NavView; visibleEmails: Email[] }) {
  const Panel = isFolder(view.id) ? null : PANELS[view.id];
  return (
    <InlineErrorBoundary key={view.id} componentName={view.label}>
      {Panel ? <Panel /> : <MailboxView emails={visibleEmails} />}
    </InlineErrorBoundary>
  );
}
