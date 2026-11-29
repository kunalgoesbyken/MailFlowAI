import { useAppStore } from '@/store';
import { withEmailFirst, withoutEmail } from '@/store/folder-pages';
import type { GmailService } from '@/services/gmail';
import { INBOX_LABEL, UNREAD_LABEL } from './labels';

export const findInInbox = (id: string) => useAppStore.getState().emails.inbox.find((email) => email.id === id) ?? null;

export const applyLocalChange = (id: string, added: string[], removed: string[]): void => {
  const state = useAppStore.getState();
  const email = findInInbox(id);
  if (!email) return;

  if (removed.includes(INBOX_LABEL)) {
    state.setEmails('inbox', withoutEmail(state.emails.inbox, id));
    return;
  }

  const labels = [...email.labels.filter((label) => !removed.includes(label)), ...added.filter((label) => !email.labels.includes(label))];
  state.updateEmail(id, { labels, isUnread: labels.includes(UNREAD_LABEL) });
};

export const restoreToInbox = async (gmail: GmailService, id: string): Promise<void> => {
  const email = await gmail.getMessage(id).then(gmail.parseMessage, () => null);
  if (!email || !email.labels.includes(INBOX_LABEL)) return;
  const state = useAppStore.getState();
  state.setEmails('inbox', withEmailFirst(state.emails.inbox, email));
};
