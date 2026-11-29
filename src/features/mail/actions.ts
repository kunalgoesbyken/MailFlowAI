import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { createGmailApiError, logError } from '@/lib/errors';
import type { Email } from '@/types/email';
import { getMailService } from '@/features/flow/mail-service';
import { findEmail } from '@/features/flow/selection';
import { errorDetails } from './mailbox';

const STARRED = 'STARRED';
const INBOX = 'INBOX';
const TRASH = 'TRASH';

const withoutEmail = (list: Email[], emailId: string): Email[] => list.filter((email) => email.id !== emailId);

const setStarred = (emailId: string, starred: boolean): void => {
  const others = (findEmail(emailId)?.labels ?? []).filter((label) => label !== STARRED);
  useAppStore.getState().updateEmail(emailId, { labels: starred ? [...others, STARRED] : others });
};

export const starEmail = async (emailId: string): Promise<void> => {
  const star = !findEmail(emailId)?.labels.includes(STARRED);
  setStarred(emailId, star);
  try {
    const gmail = await getMailService();
    await gmail.modifyMessage(emailId, star ? [STARRED] : [], star ? [] : [STARRED]);
    toast.success(star ? 'Starred' : 'Star removed');
  } catch (error) {
    setStarred(emailId, !star);
    toast.error(error instanceof Error ? error.message : 'Failed to update star');
  }
};

export const archiveEmail = async (emailId: string): Promise<void> => {
  try {
    const gmail = await getMailService();
    await gmail.modifyMessage(emailId, [], [INBOX]);
    const state = useAppStore.getState();
    const labels = findEmail(emailId)?.labels ?? [];
    state.updateEmail(emailId, { labels: labels.filter((label) => label !== INBOX) });
    state.setEmails('inbox', withoutEmail(state.emails.inbox, emailId));
    toast.success('Archived');
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Failed to archive email');
  }
};

export const deleteEmail = async (emailId: string): Promise<void> => {
  try {
    const gmail = await getMailService();
    await gmail.modifyMessage(emailId, [TRASH], []);
    const state = useAppStore.getState();
    state.setEmails('inbox', withoutEmail(state.emails.inbox, emailId));
    state.setEmails('sent', withoutEmail(state.emails.sent, emailId));
    state.setSelectedEmailId(null);
    toast.success('Moved to trash');
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Failed to delete email');
  }
};

export const markAsRead = async (emailId: string, isRead = true): Promise<void> => {
  try {
    const gmail = await getMailService();
    await (isRead ? gmail.markAsRead(emailId) : gmail.markAsUnread(emailId));
    useAppStore.getState().updateEmail(emailId, { isUnread: !isRead });
  } catch (error) {
    logError(createGmailApiError({ userMessage: 'Failed to update email status.', ...errorDetails(error, 'Modify failed') }));
  }
};
