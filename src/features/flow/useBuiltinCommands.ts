import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import type { Email, ViewType } from '@/types/email';
import { normalizeAccount } from '@/lib/account-data';
import { getAccount } from './account';
import { registerCommands } from './commands';
import { useFlowStore } from './flow-store';
import { trackReply } from './reminders';
import { canSnooze, getSelectedEmail, requestSnooze } from './selection';
import { insertIntoComposer } from './composer-bridge';
import { useSnippetsStore } from './snippets-store';
import { SHORTCUT_KEYS } from './shortcuts';
import { archiveEmail, markAsRead, starEmail } from '@/features/mail/actions';
import { startCompose, startForward, startReply } from '@/features/mail/compose/start';

const DEFAULT_FOLLOW_UP_DAYS = 3;

const hasSelection = () => getSelectedEmail() !== null;

const withSelected = (action: (emailId: string) => void, closeAfter = false) => () => {
  const email = getSelectedEmail();
  if (!email) return;
  action(email.id);
  if (closeAfter) useAppStore.getState().setSelectedEmailId(null);
};

const goTo = (view: ViewType) => () => useAppStore.getState().setCurrentView(view);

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

    return registerCommands([
      { id: 'compose', title: 'New message', group: 'Compose', shortcut: SHORTCUT_KEYS.compose, keywords: ['write', 'email'], run: startCompose },
      { id: 'go-inbox', title: 'Go to Inbox', group: 'Go to', run: goTo('inbox') },
      { id: 'go-sent', title: 'Go to Sent', group: 'Go to', run: goTo('sent') },
      { id: 'go-waiting', title: 'Go to Waiting on reply', group: 'Go to', keywords: ['follow up', 'reminders'], run: goTo('waiting') },
      { id: 'go-snoozed', title: 'Go to Snoozed', group: 'Go to', run: goTo('snoozed') },
      { id: 'reply', title: 'Reply', group: 'Email', shortcut: SHORTCUT_KEYS.reply, isAvailable: hasSelection, run: withSelected(startReply) },
      { id: 'forward', title: 'Forward', group: 'Email', shortcut: SHORTCUT_KEYS.forward, isAvailable: hasSelection, run: withSelected(startForward) },
      { id: 'star', title: 'Star or unstar', group: 'Email', shortcut: SHORTCUT_KEYS.star, isAvailable: hasSelection, run: withSelected(starEmail) },
      { id: 'archive', title: 'Archive', group: 'Email', shortcut: SHORTCUT_KEYS.archive, isAvailable: hasSelection, run: withSelected(archiveEmail, true) },
      { id: 'mark-read', title: 'Mark as read', group: 'Email', isAvailable: hasSelection, run: withSelected((id) => markAsRead(id, true)) },
      { id: 'mark-unread', title: 'Mark as unread', group: 'Email', shortcut: SHORTCUT_KEYS.markUnread, isAvailable: hasSelection, run: withSelected((id) => markAsRead(id, false), true) },
      {
        id: 'snooze',
        title: 'Snooze',
        group: 'Email',
        shortcut: SHORTCUT_KEYS.snooze,
        keywords: ['remind', 'later'],
        isAvailable: () => canSnooze(getSelectedEmail()),
        run: withSelected(requestSnooze),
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
    ]);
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
