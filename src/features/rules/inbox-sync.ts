import { useAppStore } from '@/store';
import { withEmailFirst, withoutEmail } from '@/store/folder-pages';
import type { MailReader } from '@/services/mail/ports';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';

export const findInInbox = (id: string) => useAppStore.getState().emails.inbox.find((email) => email.id === id) ?? null;

export const applyLocalChange = (id: string, added: string[], removed: string[]): void => {
  const state = useAppStore.getState();
  const email = findInInbox(id);
  if (!email) return;

  if (removed.includes(SYSTEM_LABEL.inbox)) {
    state.setEmails('inbox', withoutEmail(state.emails.inbox, id));
    return;
  }

  const labels = [...email.labels.filter((label) => !removed.includes(label)), ...added.filter((label) => !email.labels.includes(label))];
  state.updateEmail(id, { labels, isUnread: labels.includes(SYSTEM_LABEL.unread) });
};

export const restoreToInbox = async (reader: Pick<MailReader, 'get'>, id: string): Promise<void> => {
  const email = await reader.get(id).catch(() => null);
  if (!email || !email.labels.includes(SYSTEM_LABEL.inbox)) return;
  const state = useAppStore.getState();
  state.setEmails('inbox', withEmailFirst(state.emails.inbox, email));
};
