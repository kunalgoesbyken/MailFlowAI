import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { useFlowStore } from '@/features/flow/flow-store';
import { requestSnooze } from '@/features/flow/selection';
import { archiveEmail, deleteEmail, markAsRead, starEmail } from '@/features/mail/actions';
import { startCompose, startForward, startReply } from '@/features/mail/compose/start';
import { selectEmail } from '@/features/mail/select';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

export function useAppHotkeys(visibleEmails: Email[]): void {
  const selectedEmailId = useAppStore((state) => state.selectedEmailId);
  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
  const toggleOverlay = useFlowStore((state) => state.toggleOverlay);

  useKeyboardShortcuts({
    emails: visibleEmails,
    selectedEmailId,
    onSelectEmail: selectEmail,
    onBack: () => setSelectedEmailId(null),
    onCompose: startCompose,
    onReply: startReply,
    onForward: startForward,
    onStar: starEmail,
    onArchive: archiveEmail,
    onDelete: deleteEmail,
    onMarkUnread: (emailId) => markAsRead(emailId, false),
    onSnooze: requestSnooze,
    onTogglePalette: () => toggleOverlay('palette'),
    onShowHelp: () => toggleOverlay('help'),
  });
}
