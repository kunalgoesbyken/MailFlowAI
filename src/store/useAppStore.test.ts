import { beforeEach, describe, expect, it } from 'vitest';
import type { Email } from '@/types/email';
import { useAppStore } from './useAppStore';

const email = (id: string): Email => ({
  id,
  threadId: id,
  snippet: '',
  subject: id,
  from: { email: 'a@example.com' },
  to: [],
  date: new Date(2026, 0, 1),
  body: '',
  isUnread: true,
  labels: ['INBOX'],
});

describe('app store', () => {
  beforeEach(() => {
    useAppStore.setState({ compose: null, currentView: 'inbox', filters: { inbox: {}, sent: {} }, emails: { inbox: [], sent: [] } });
  });

  it('opens the composer with empty defaults and closes it', () => {
    useAppStore.getState().openCompose({ to: 'b@example.com', isAIComposed: true });
    expect(useAppStore.getState().compose).toEqual({ to: 'b@example.com', subject: '', body: '', cc: '', bcc: '', isAIComposed: true });
    useAppStore.getState().closeCompose();
    expect(useAppStore.getState().compose).toBeNull();
  });

  it('keeps filters per folder and ignores filters on other views', () => {
    const store = useAppStore.getState();
    store.setFilters({ query: 'invoice' });
    expect(useAppStore.getState().filters.inbox).toEqual({ query: 'invoice' });
    store.setCurrentView('cleanup');
    store.setFilters({ query: 'ignored' });
    expect(useAppStore.getState().filters).toEqual({ inbox: { query: 'invoice' }, sent: {} });
  });

  it('updates an email in place and leaves untouched lists identical', () => {
    useAppStore.getState().setEmails('inbox', [email('a'), email('b')]);
    const sentBefore = useAppStore.getState().emails.sent;
    useAppStore.getState().updateEmail('a', { isUnread: false });
    const { emails } = useAppStore.getState();
    expect(emails.inbox.map((item) => item.isUnread)).toEqual([false, true]);
    expect(emails.sent).toBe(sentBefore);
  });
});
