import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import type { ViewType } from '@/types/email';
import { registerCommands, type Command } from './commands';
import { useFlowStore } from './flow-store';
import { getMailService } from './mail-service';
import { trackReply } from './reminders';
import { canSnooze, getSelectedEmail, requestSnooze } from './selection';
import { SNOOZE_LABEL } from './snooze';
import { insertIntoComposer } from './composer-bridge';
import { useSnippetsStore } from './snippets-store';

const DEFAULT_FOLLOW_UP_DAYS = 3;

export type BuiltinCommandHandlers = {
  onCompose: () => void;
  onReply: (emailId: string) => void;
  onForward: (emailId: string) => void;
  onStar: (emailId: string) => void;
  onArchive: (emailId: string) => void;
  onMarkRead: (emailId: string, isRead: boolean) => void;
  onOpenAssistant: () => void;
};

const hasSelection = () => getSelectedEmail() !== null;

const withSelected = (action: (emailId: string) => void, closeAfter = false) => () => {
  const email = getSelectedEmail();
  if (!email) return;
  action(email.id);
  if (closeAfter) useAppStore.getState().setSelectedEmailId(null);
};

const goTo = (view: ViewType) => () => useAppStore.getState().setCurrentView(view);

const applyLabelCommands = async (): Promise<Command[] | void> => {
  const email = getSelectedEmail();
  if (!email) return;

  const gmail = await getMailService();
  const labels = (await gmail.listLabels()).filter((label) => label.type === 'user' && label.name !== SNOOZE_LABEL);
  if (labels.length === 0) {
    toast.info('You have no labels yet');
    return;
  }

  return labels.map((label) => ({
    id: `apply-label:${label.id}`,
    title: label.name,
    group: 'Apply label',
    run: async () => {
      await gmail.modifyMessage(email.id, [label.id], []);
      const current = useAppStore.getState();
      const labelIds = current.emails.inbox.concat(current.emails.sent).find((item) => item.id === email.id)?.labels ?? email.labels;
      current.updateEmail(email.id, { labels: [...labelIds, label.id] });
      toast.success(`Labelled ${label.name}`);
    },
  }));
};

const followUpSelected = async () => {
  const email = getSelectedEmail();
  const recipient = email?.to[0]?.email;
  if (!email || !recipient) {
    toast.info('This conversation has no recipient to wait on');
    return;
  }
  await trackReply({ threadId: email.threadId, to: recipient, subject: email.subject, afterDays: DEFAULT_FOLLOW_UP_DAYS });
  toast.success(`Watching this conversation. You will be reminded in ${DEFAULT_FOLLOW_UP_DAYS} days if nobody replies.`);
};

const insertSnippet = (body: string) => () => {
  if (insertIntoComposer(body)) return;
  useAppStore.getState().setCompose({
    isOpen: true,
    to: '',
    subject: '',
    body,
    cc: '',
    bcc: '',
    isSending: false,
    isAIComposed: false,
  });
};

export function useBuiltinCommands(handlers: BuiltinCommandHandlers): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const { resolvedTheme, setTheme } = useTheme();
  const themeRef = useRef({ resolvedTheme, setTheme });
  themeRef.current = { resolvedTheme, setTheme };

  useEffect(() => {
    const flow = useFlowStore.getState();
    const current = () => handlersRef.current;

    return registerCommands([
      { id: 'compose', title: 'New message', group: 'Compose', shortcut: 'c', keywords: ['write', 'email'], run: () => current().onCompose() },
      { id: 'go-inbox', title: 'Go to Inbox', group: 'Go to', run: goTo('inbox') },
      { id: 'go-sent', title: 'Go to Sent', group: 'Go to', run: goTo('sent') },
      { id: 'go-waiting', title: 'Go to Waiting on reply', group: 'Go to', keywords: ['follow up', 'reminders'], run: goTo('waiting') },
      { id: 'go-snoozed', title: 'Go to Snoozed', group: 'Go to', run: goTo('snoozed') },
      { id: 'reply', title: 'Reply', group: 'Email', shortcut: 'r', isAvailable: hasSelection, run: withSelected((id) => current().onReply(id)) },
      { id: 'forward', title: 'Forward', group: 'Email', shortcut: 'f', isAvailable: hasSelection, run: withSelected((id) => current().onForward(id)) },
      { id: 'star', title: 'Star or unstar', group: 'Email', shortcut: 's', isAvailable: hasSelection, run: withSelected((id) => current().onStar(id)) },
      { id: 'archive', title: 'Archive', group: 'Email', shortcut: 'e', isAvailable: hasSelection, run: withSelected((id) => current().onArchive(id), true) },
      { id: 'mark-read', title: 'Mark as read', group: 'Email', isAvailable: hasSelection, run: withSelected((id) => current().onMarkRead(id, true)) },
      { id: 'mark-unread', title: 'Mark as unread', group: 'Email', shortcut: 'u', isAvailable: hasSelection, run: withSelected((id) => current().onMarkRead(id, false), true) },
      {
        id: 'snooze',
        title: 'Snooze',
        group: 'Email',
        shortcut: 'h',
        keywords: ['remind', 'later'],
        isAvailable: () => canSnooze(getSelectedEmail()),
        run: withSelected(requestSnooze),
      },
      { id: 'apply-label', title: 'Apply label...', group: 'Email', keywords: ['tag', 'folder'], isAvailable: hasSelection, run: applyLabelCommands },
      {
        id: 'follow-up',
        title: 'Follow up if no reply',
        group: 'Email',
        keywords: ['waiting', 'remind', 'nudge'],
        isAvailable: hasSelection,
        run: followUpSelected,
      },
      { id: 'assistant', title: 'Open assistant', group: 'View', keywords: ['ai', 'chat', 'copilot'], run: () => current().onOpenAssistant() },
      {
        id: 'toggle-theme',
        title: 'Toggle light and dark theme',
        group: 'Settings',
        keywords: ['dark mode', 'appearance'],
        run: () => themeRef.current.setTheme(themeRef.current.resolvedTheme === 'dark' ? 'light' : 'dark'),
      },
      { id: 'snippets', title: 'Settings: Snippets', group: 'Settings', keywords: ['templates', 'canned', 'text expander'], run: () => flow.openOverlay('snippets') },
      { id: 'shortcuts', title: 'Settings: Keyboard shortcuts', group: 'Settings', shortcut: '?', keywords: ['help', 'keys'], run: () => flow.openOverlay('help') },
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
