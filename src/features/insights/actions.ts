import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { DEFAULT_FILTERS } from '@/features/cleanup/senders';
import { useCleanupStore } from '@/features/cleanup/store';
import { seedRuleText } from '@/features/rules/composer-seed';
import type { Suggestion, SuggestionKind } from './types';

export const ACTION_LABELS: Record<SuggestionKind, string> = {
  unsubscribe: 'Review in Cleanup',
  rule: 'Set up in Automations',
  snooze: 'Show unread in inbox',
};

export const openSenderInCleanup = (email: string): void => {
  const cleanup = useCleanupStore.getState();
  cleanup.patch({ tab: 'senders', filters: { ...DEFAULT_FILTERS, query: email } });
  useAppStore.getState().setCurrentView('cleanup');
  if (cleanup.phase === 'idle') toast.info('Scan your inbox in Cleanup to see the unsubscribe options for this sender.');
};

const ruleTextFor = (email: string, name: string | null): string =>
  `Label emails from ${email} as ${name ?? email}`;

const openRuleComposer = (email: string, name: string | null): void => {
  seedRuleText(ruleTextFor(email, name));
  useAppStore.getState().setCurrentView('automations');
  toast.info('Check the rule text, then press Create rule to preview it before saving.');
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
  else openRuleComposer(suggestion.senderEmail, suggestion.senderName);
};
