import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { selectEmail } from '@/features/mail/select';
import { useBuiltinCommands } from '../useBuiltinCommands';
import { useFlowBackground } from '../useFlowBackground';
import { useSendGuards } from '../useUndoSend';
import { CommandPalette } from './CommandPalette';
import { ShortcutsHelp } from './ShortcutsHelp';
import { SnippetsDialog } from './SnippetsDialog';
import { SnoozeDialog } from './SnoozeDialog';

const openEmail = (email: Email): void => {
  const state = useAppStore.getState();
  const view = email.labels.includes('SENT') && !email.labels.includes('INBOX') ? 'sent' : 'inbox';
  if (state.search.isSearchMode) state.clearSearch();
  if (state.currentView !== view) state.setCurrentView(view);
  void selectEmail(email);
};

export function FlowRoot({ onOpenAssistant }: { onOpenAssistant: () => void }) {
  useBuiltinCommands(onOpenAssistant);
  useFlowBackground();
  useSendGuards();

  return (
    <>
      <CommandPalette onOpenEmail={openEmail} />
      <ShortcutsHelp />
      <SnippetsDialog />
      <SnoozeDialog />
    </>
  );
}
