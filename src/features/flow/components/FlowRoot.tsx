import { openEmail } from '../open-email';
import { useBuiltinCommands } from '../useBuiltinCommands';
import { useFlowBackground } from '../useFlowBackground';
import { useSendGuards } from '../useUndoSend';
import { CommandPalette } from './CommandPalette';
import { ShortcutsHelp } from './ShortcutsHelp';
import { SnippetsDialog } from './SnippetsDialog';
import { SnoozeDialog } from './SnoozeDialog';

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
