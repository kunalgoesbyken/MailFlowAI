import type { Email } from '@/types/email';
import { InlineErrorBoundary } from '@/components/ErrorBoundary';
import { MailboxView } from '@/features/mail/list/MailboxView';
import type { NavView } from './views';

export function ViewRouter({ view, visibleEmails }: { view: NavView; visibleEmails: Email[] }) {
  return (
    <InlineErrorBoundary key={view.id} componentName={view.label}>
      {view.kind === 'panel' ? <view.Panel /> : <MailboxView emails={visibleEmails} />}
    </InlineErrorBoundary>
  );
}
