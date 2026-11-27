import { useCallback } from 'react';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { useBuiltinCommands, type BuiltinCommandHandlers } from '../useBuiltinCommands';
import { useFlowBackground } from '../useFlowBackground';
import { useSendGuards } from '../useUndoSend';
import { CommandPalette } from './CommandPalette';
import { ShortcutsHelp } from './ShortcutsHelp';
import { SnippetsDialog } from './SnippetsDialog';
import { SnoozeDialog } from './SnoozeDialog';

type FlowRootProps = BuiltinCommandHandlers & {
  onSelectEmail: (email: Email) => void;
};

export function FlowRoot({ onSelectEmail, ...commandHandlers }: FlowRootProps) {
  useBuiltinCommands(commandHandlers);
  useFlowBackground();
  useSendGuards();

  const openEmail = useCallback(
    (email: Email) => {
      const state = useAppStore.getState();
      const view = email.labels.includes('SENT') && !email.labels.includes('INBOX') ? 'sent' : 'inbox';
      if (state.search.isSearchMode) state.clearSearch();
      if (state.currentView !== view) state.setCurrentView(view);
      onSelectEmail(email);
    },
    [onSelectEmail]
  );

  return (
    <>
      <CommandPalette onOpenEmail={openEmail} />
      <ShortcutsHelp />
      <SnippetsDialog />
      <SnoozeDialog />
    </>
  );
}
