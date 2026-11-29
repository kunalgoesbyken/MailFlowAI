import dynamic from 'next/dynamic';
import { useAppStore } from '@/store';
import { useOnceTrue } from '@/lib/use-once-true';
import type { Email } from '@/types/email';
import { selectEmail } from '@/features/mail/select';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { useBuiltinCommands } from '../useBuiltinCommands';
import { useFlowBackground } from '../useFlowBackground';
import { useSettingsSync } from '@/features/sync/useSettingsSync';
import { SyncDialog } from '@/features/sync/components/SyncDialog';
import { useSendGuards } from '../useUndoSend';
import { useOverlayOpen } from '../flow-store';
import { ShortcutsHelp } from './ShortcutsHelp';
import { SnippetsDialog } from './SnippetsDialog';
import { SnoozeDialog } from './SnoozeDialog';

const CommandPalette = dynamic(() => import('./CommandPalette').then((m) => m.CommandPalette), { ssr: false });

const openEmail = (email: Email): void => {
  const state = useAppStore.getState();
  const view = email.labels.includes(SYSTEM_LABEL.sent) && !email.labels.includes(SYSTEM_LABEL.inbox) ? 'sent' : 'inbox';
  if (state.search.isSearchMode) state.clearSearch();
  if (state.currentView !== view) state.setCurrentView(view);
  void selectEmail(email);
};

export function FlowRoot({ onOpenAssistant }: { onOpenAssistant: () => void }) {
  useBuiltinCommands(onOpenAssistant);
  useFlowBackground();
  useSendGuards();
  useSettingsSync();
  const paletteRequested = useOnceTrue(useOverlayOpen('palette'));

  return (
    <>
      {paletteRequested && <CommandPalette onOpenEmail={openEmail} />}
      <ShortcutsHelp />
      <SnippetsDialog />
      <SyncDialog />
      <SnoozeDialog />
    </>
  );
}
