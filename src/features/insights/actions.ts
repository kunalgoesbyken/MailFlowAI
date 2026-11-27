import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { getAccount } from '@/features/flow/account';
import { DEFAULT_FILTERS } from '@/features/cleanup/senders';
import { useCleanupStore } from '@/features/cleanup/store';
import type { Suggestion, SuggestionKind } from './types';

const GMAIL_WEB_URL = 'https://mail.google.com/mail/';

export const ACTION_LABELS: Record<SuggestionKind, string> = {
  unsubscribe: 'Review in Cleanup',
  rule: 'Create filter in Gmail',
  snooze: 'Show unread in inbox',
};

export const openSenderInCleanup = (email: string): void => {
  const cleanup = useCleanupStore.getState();
  cleanup.patch({ tab: 'senders', filters: { ...DEFAULT_FILTERS, query: email } });
  useAppStore.getState().setCurrentView('cleanup');
  if (cleanup.phase === 'idle') toast.info('Scan your inbox in Cleanup to see the unsubscribe options for this sender.');
};

export const gmailFilterUrl = (email: string): string => {
  const url = new URL(GMAIL_WEB_URL);
  const account = getAccount();
  if (account) url.searchParams.set('authuser', account);
  url.hash = `create-filter/from=${encodeURIComponent(email)}`;
  return url.toString();
};

const showUnread = (email: string | null): void => {
  const app = useAppStore.getState();
  app.setCurrentView('inbox');
  app.setFilters(email ? { sender: email, isUnread: true } : { isUnread: true });
  toast.info('Showing the unread mail already loaded in your inbox. Open a message and press h to snooze it.');
};

export const runSuggestion = (suggestion: Suggestion): void => {
  if (suggestion.kind === 'snooze') {
    showUnread(suggestion.senderEmail);
    return;
  }
  if (!suggestion.senderEmail) return;
  if (suggestion.kind === 'unsubscribe') openSenderInCleanup(suggestion.senderEmail);
  else window.open(gmailFilterUrl(suggestion.senderEmail), '_blank', 'noopener,noreferrer');
};
