import { useEffect, useRef } from 'react';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { useFlowStore } from '@/features/flow/flow-store';
import { requestSnooze } from '@/features/flow/selection';
import { SHORTCUT_KEYS, shortcutKey } from '@/features/flow/shortcuts';
import { archiveEmail, deleteEmail, markAsRead, starEmail } from '@/features/mail/actions';
import { startCompose, startForward, startReply } from '@/features/mail/compose/start';
import { SEARCH_INPUT_ID } from '@/features/mail/filter/SearchInput';
import { selectEmail } from '@/features/mail/select';

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

const isTypingTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (TYPING_TAGS.has(target.tagName) || target.isContentEditable);

const hasModifier = (event: KeyboardEvent): boolean => event.metaKey || event.ctrlKey || event.altKey;

const isPaletteToggle = (event: KeyboardEvent, key: string): boolean =>
  (event.metaKey || event.ctrlKey) && !event.altKey && key.toLowerCase() === SHORTCUT_KEYS.palette;

const closeEmail = (): void => useAppStore.getState().setSelectedEmailId(null);

const onSelected = (action: (emailId: string) => unknown, thenClose = false) => (): void => {
  const emailId = useAppStore.getState().selectedEmailId;
  if (!emailId) return;
  void action(emailId);
  if (thenClose) closeEmail();
};

const toggleOverlay = (kind: 'palette' | 'help') => (): void => useFlowStore.getState().toggleOverlay(kind);

const EMAIL_ACTIONS = new Map<string, () => void>([
  [SHORTCUT_KEYS.compose, startCompose],
  [SHORTCUT_KEYS.search, () => document.getElementById(SEARCH_INPUT_ID)?.focus()],
  [SHORTCUT_KEYS.back, closeEmail],
  [SHORTCUT_KEYS.reply, onSelected(startReply)],
  [SHORTCUT_KEYS.forward, onSelected(startForward)],
  [SHORTCUT_KEYS.star, onSelected(starEmail)],
  [SHORTCUT_KEYS.archive, onSelected(archiveEmail, true)],
  [SHORTCUT_KEYS.trash, onSelected(deleteEmail, true)],
  [SHORTCUT_KEYS.markUnread, onSelected((emailId) => markAsRead(emailId, false), true)],
  [SHORTCUT_KEYS.snooze, onSelected(requestSnooze)],
  [SHORTCUT_KEYS.help, toggleOverlay('help')],
]);

const STEPS = new Map<string, 1 | -1>([
  [SHORTCUT_KEYS.next, 1],
  [SHORTCUT_KEYS.previous, -1],
]);

const moveSelection = (emails: Email[], step: 1 | -1): void => {
  const current = emails.findIndex((email) => email.id === useAppStore.getState().selectedEmailId);
  const next = emails[Math.min(Math.max(current + step, 0), emails.length - 1)];
  if (next) void selectEmail(next);
};

export function useAppHotkeys(visibleEmails: Email[]): void {
  const emailsRef = useRef(visibleEmails);
  emailsRef.current = visibleEmails;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = shortcutKey(event);
      if (!key) return;

      if (isPaletteToggle(event, key)) {
        event.preventDefault();
        toggleOverlay('palette')();
        return;
      }

      if (event.defaultPrevented || isTypingTarget(event.target) || hasModifier(event)) return;
      if (useFlowStore.getState().overlay) return;

      const step = STEPS.get(key);
      const action = step ? () => moveSelection(emailsRef.current, step) : EMAIL_ACTIONS.get(key);
      if (!action) return;
      event.preventDefault();
      action();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
