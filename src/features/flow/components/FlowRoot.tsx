import dynamic from 'next/dynamic';
import { useOnceTrue } from '@/lib/use-once-true';
import { openEmail } from '../open-email';
import { useBuiltinCommands } from '../useBuiltinCommands';
import { useFlowBackground } from '../useFlowBackground';
import { useSettingsSync } from '@/features/sync/useSettingsSync';
import { SyncDialog } from '@/features/sync/components/SyncDialog';
import { LocalAiDialog } from '@/features/local-ai/components/LocalAiDialog';
import { useSendGuards } from '../useUndoSend';
import { useOverlayOpen } from '../flow-store';
import { ShortcutsHelp } from './ShortcutsHelp';
import { SnippetsDialog } from './SnippetsDialog';
import { SnoozeDialog } from './SnoozeDialog';

const CommandPalette = dynamic(() => import('./CommandPalette').then((m) => m.CommandPalette), { ssr: false });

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
      <LocalAiDialog />
    </>
  );
}
