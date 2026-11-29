import { useEffect, useRef } from 'react';
import type { Email } from '@/types/email';
import { useFlowStore } from '@/features/flow/flow-store';
import { SHORTCUT_KEYS, shortcutKey } from '@/features/flow/shortcuts';

interface KeyboardShortcutHandlers {
  emails: Email[];
  selectedEmailId: string | null;
  onSelectEmail: (email: Email) => void;
  onBack: () => void;
  onCompose: () => void;
  onReply: (emailId: string) => void;
  onForward: (emailId: string) => void;
  onStar: (emailId: string) => void;
  onArchive: (emailId: string) => void;
  onDelete: (emailId: string) => void;
  onMarkUnread: (emailId: string) => void;
  onSnooze: (emailId: string) => void;
  onTogglePalette: () => void;
  onShowHelp: () => void;
}

const isTypingTarget = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  return !!el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);
};

export function useKeyboardShortcuts(handlers: KeyboardShortcutHandlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = shortcutKey(e);
      if (!key) return;

      if ((e.metaKey || e.ctrlKey) && !e.altKey && key.toLowerCase() === SHORTCUT_KEYS.palette) {
        e.preventDefault();
        handlersRef.current.onTogglePalette();
        return;
      }

      if (e.defaultPrevented || isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (useFlowStore.getState().overlay) return;

      const {
        emails,
        selectedEmailId,
        onSelectEmail,
        onBack,
        onCompose,
        onReply,
        onForward,
        onStar,
        onArchive,
        onDelete,
        onMarkUnread,
        onSnooze,
        onShowHelp,
      } = handlersRef.current;

      const moveSelection = (step: 1 | -1) => {
        const current = emails.findIndex((email) => email.id === selectedEmailId);
        const next = emails[Math.min(Math.max(current + step, 0), emails.length - 1)];
        if (next) onSelectEmail(next);
      };

      const withSelected = (action: (id: string) => void, closeAfter = false) => {
        if (!selectedEmailId) return;
        action(selectedEmailId);
        if (closeAfter) onBack();
      };

      const actions = new Map<string, () => void>([
        [SHORTCUT_KEYS.next, () => moveSelection(1)],
        [SHORTCUT_KEYS.previous, () => moveSelection(-1)],
        [SHORTCUT_KEYS.compose, onCompose],
        [SHORTCUT_KEYS.search, () => document.getElementById('search-input')?.focus()],
        [SHORTCUT_KEYS.back, onBack],
        [SHORTCUT_KEYS.reply, () => withSelected(onReply)],
        [SHORTCUT_KEYS.forward, () => withSelected(onForward)],
        [SHORTCUT_KEYS.star, () => withSelected(onStar)],
        [SHORTCUT_KEYS.archive, () => withSelected(onArchive, true)],
        [SHORTCUT_KEYS.trash, () => withSelected(onDelete, true)],
        [SHORTCUT_KEYS.markUnread, () => withSelected(onMarkUnread, true)],
        [SHORTCUT_KEYS.snooze, () => withSelected(onSnooze)],
        [SHORTCUT_KEYS.help, onShowHelp],
      ]);

      const action = actions.get(key);
      if (!action) return;
      e.preventDefault();
      action();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
