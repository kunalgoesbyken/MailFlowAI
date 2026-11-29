import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { useMultiSelect } from '@/features/bulk/multi-select';
import type { Email, ViewType } from '@/types/email';
import { normalizeAccount } from '@/lib/account-data';
import { getAccount } from './account';
import { registerCommands, type Command } from './commands';
import { useFlowStore } from './flow-store';
import { trackReply } from './reminders';
import { canSnooze, getActionTargets, getSelectedEmail, requestSnooze } from './selection';
import { getCapabilities } from './mail-service';
import { insertIntoComposer } from './composer-bridge';
import { useSnippetsStore } from './snippets-store';
import { SHORTCUT_KEYS } from './shortcuts';
import {
  ARCHIVE,
  DELETE_FOREVER,
  MARK_READ,
  MARK_UNREAD,
  MOVE_TO_INBOX,
  TRASH,
  performBulkAction,
  type BulkAction,
} from '@/features/bulk/actions';
import { archiveEmail, deleteEmail, markAsRead, moveEmailToInbox, starEmail } from '@/features/mail/actions';
import { startCompose, startForward, startReply } from '@/features/mail/compose/start';
import { kindOf } from '@/features/mail/email-state';
import { isViewSupported, navView } from '@/features/shell/nav';

const DEFAULT_FOLLOW_UP_DAYS = 3;

const hasSelection = () => getSelectedEmail() !== null;

const hasSingleTarget = () => getActionTargets().length === 1;

const allTargetsAre = (...kinds: ReturnType<typeof kindOf>[]) => () => {
  const targets = getActionTargets();
  return targets.length > 0 && targets.every((email) => kinds.includes(kindOf(email)));
};

const withSelected = (action: (emailId: string) => void, closeAfter = false) => () => {
  const email = getSelectedEmail();
  if (!email) return;
  action(email.id);
  if (closeAfter) useAppStore.getState().setSelectedEmailId(null);
};

const onSingleTarget = (action: (emailId: string) => void) => () => {
  const [email] = getActionTargets();
  if (email) action(email.id);
};

const onTargets = (single: (emailId: string) => void, many: BulkAction, closeAfter = false) => () => {
  if (useMultiSelect.getState().ids.size > 0) {
    void performBulkAction(many, getActionTargets());
    return;
  }
  withSelected(single, closeAfter)();
};

const goTo = (view: ViewType) => () => useAppStore.getState().setCurrentView(view);

const GO_TO_VIEWS: ViewType[] = ['inbox', 'starred', 'snoozed', 'sent', 'drafts', 'important', 'all', 'spam', 'trash', 'waiting'];

const goToCommands = (): Command[] =>
  GO_TO_VIEWS.map((id) => {
    const { label } = navView(id);
    return {
      id: `go-${id}`,
      title: `Go to ${label}`,
      group: 'Go to',
      keywords: id === 'waiting' ? ['follow up', 'reminders'] : [],
      isAvailable: () => isViewSupported(id, getCapabilities()),
      run: goTo(id),
    };
  });

const otherParticipant = (email: Email, account: string | null): string | undefined =>
  [email.from, ...email.to].map((person) => person.email).find((address) => address && normalizeAccount(address) !== account);

const followUpSelected = async () => {
  const email = getSelectedEmail();
  const recipient = email ? otherParticipant(email, getAccount()) : undefined;
  if (!email || !recipient) {
    toast.info('This conversation has no recipient to wait on');
    return;
  }
  await trackReply({ threadId: email.threadId, to: recipient, subject: email.subject, afterDays: DEFAULT_FOLLOW_UP_DAYS });
  toast.success(`Watching this conversation. You will be reminded in ${DEFAULT_FOLLOW_UP_DAYS} days if nobody replies.`);
};

const insertSnippet = (body: string) => () => {
  if (insertIntoComposer(body)) return;
  useAppStore.getState().openCompose({ body });
};

export function useBuiltinCommands(onOpenAssistant: () => void): void {
  const openAssistantRef = useRef(onOpenAssistant);
  openAssistantRef.current = onOpenAssistant;
  const { resolvedTheme, setTheme } = useTheme();
  const themeRef = useRef({ resolvedTheme, setTheme });
  themeRef.current = { resolvedTheme, setTheme };

  useEffect(() => {
    const flow = useFlowStore.getState();

    const builtin: Command[] = [
      { id: 'compose', title: 'New message', group: 'Compose', shortcut: SHORTCUT_KEYS.compose, keywords: ['write', 'email'], run: startCompose },
      ...goToCommands(),
      { id: 'reply', title: 'Reply', group: 'Email', shortcut: SHORTCUT_KEYS.reply, isAvailable: hasSingleTarget, run: onSingleTarget(startReply) },
      { id: 'forward', title: 'Forward', group: 'Email', shortcut: SHORTCUT_KEYS.forward, isAvailable: hasSingleTarget, run: onSingleTarget(startForward) },
      { id: 'star', title: 'Star or unstar', group: 'Email', shortcut: SHORTCUT_KEYS.star, isAvailable: hasSingleTarget, run: onSingleTarget(starEmail) },
      { id: 'archive', title: 'Archive', group: 'Email', shortcut: SHORTCUT_KEYS.archive, isAvailable: allTargetsAre('normal'), run: onTargets(archiveEmail, ARCHIVE, true) },
      {
        id: 'trash',
        title: 'Move to trash',
        group: 'Email',
        shortcut: SHORTCUT_KEYS.trash,
        keywords: ['delete', 'remove'],
        isAvailable: allTargetsAre('normal'),
        run: onTargets(deleteEmail, TRASH),
      },
      {
        id: 'move-to-inbox',
        title: 'Move to inbox',
        group: 'Email',
        keywords: ['restore', 'not spam', 'undelete'],
        isAvailable: allTargetsAre('trash', 'spam'),
        run: onTargets(moveEmailToInbox, MOVE_TO_INBOX, true),
      },
      {
        id: 'delete-forever',
        title: 'Delete forever',
        group: 'Email',
        keywords: ['permanently', 'remove'],
        isAvailable: allTargetsAre('trash', 'spam'),
        run: () => void performBulkAction(DELETE_FOREVER, getActionTargets()),
      },
      { id: 'mark-read', title: 'Mark as read', group: 'Email', isAvailable: allTargetsAre('normal', 'trash', 'spam'), run: onTargets((id) => markAsRead(id, true), MARK_READ) },
      {
        id: 'mark-unread',
        title: 'Mark as unread',
        group: 'Email',
        shortcut: SHORTCUT_KEYS.markUnread,
        isAvailable: allTargetsAre('normal', 'trash', 'spam'),
        run: onTargets((id) => markAsRead(id, false), MARK_UNREAD, true),
      },
      {
        id: 'snooze',
        title: 'Snooze',
        group: 'Email',
        shortcut: SHORTCUT_KEYS.snooze,
        keywords: ['remind', 'later'],
        isAvailable: () => getActionTargets().length === 1 && canSnooze(getActionTargets()[0]),
        run: () => requestSnooze(getActionTargets()[0].id),
      },
      {
        id: 'follow-up',
        title: 'Follow up if no reply',
        group: 'Email',
        keywords: ['waiting', 'remind', 'nudge'],
        isAvailable: hasSelection,
        run: followUpSelected,
      },
      { id: 'assistant', title: 'Open assistant', group: 'View', keywords: ['ai', 'chat', 'copilot'], run: () => openAssistantRef.current() },
      {
        id: 'toggle-theme',
        title: 'Toggle light and dark theme',
        group: 'Settings',
        keywords: ['dark mode', 'appearance'],
        run: () => themeRef.current.setTheme(themeRef.current.resolvedTheme === 'dark' ? 'light' : 'dark'),
      },
      { id: 'snippets', title: 'Settings: Snippets', group: 'Settings', keywords: ['templates', 'canned', 'text expander'], run: () => flow.openOverlay('snippets') },
      { id: 'shortcuts', title: 'Settings: Keyboard shortcuts', group: 'Settings', shortcut: SHORTCUT_KEYS.help, keywords: ['help', 'keys'], run: () => flow.openOverlay('help') },
    ];

    return registerCommands(builtin.map((command, priority) => ({ ...command, priority })));
  }, []);

  const snippets = useSnippetsStore((state) => state.snippets);

  useEffect(
    () =>
      registerCommands(
        snippets.map((snippet) => ({
          id: `snippet:${snippet.id}`,
          title: `Insert snippet ${snippet.trigger}`,
          group: 'Snippets',
          keywords: [snippet.body],
          run: insertSnippet(snippet.body),
        }))
      ),
    [snippets]
  );
}
