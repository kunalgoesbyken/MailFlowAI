import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { withoutEmail } from '@/store/folder-pages';
import { createGmailApiError, logError } from '@/lib/errors';
import { getMailProvider } from '@/features/flow/mail-service';
import { findEmail } from '@/features/flow/selection';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { LabelChange } from '@/services/mail/types';
import { errorDetails } from './mailbox';
import { resolveModified } from '@/services/mail/modified-id';
import { applyMoved } from './moved';

const MODIFY_FAILED = 'Modify failed';

const modifyOrThrow = async (emailId: string, change: LabelChange, failure: string): Promise<string> => {
  const { writer } = await getMailProvider();
  const outcome = await writer.modify([emailId], change);
  const id = resolveModified(outcome, emailId, failure);
  applyMoved(outcome.moved);
  return id;
};

const setStarred = (emailId: string, starred: boolean): void => {
  const others = (findEmail(emailId)?.labels ?? []).filter((label) => label !== SYSTEM_LABEL.starred);
  useAppStore.getState().updateEmail(emailId, { labels: starred ? [...others, SYSTEM_LABEL.starred] : others });
};

export const starEmail = async (emailId: string): Promise<void> => {
  const star = !findEmail(emailId)?.labels.includes(SYSTEM_LABEL.starred);
  setStarred(emailId, star);
  try {
    const change = star ? { add: [SYSTEM_LABEL.starred], remove: [] } : { add: [], remove: [SYSTEM_LABEL.starred] };
    await modifyOrThrow(emailId, change, 'Failed to update star');
    toast.success(star ? 'Starred' : 'Star removed');
  } catch (error) {
    setStarred(emailId, !star);
    toast.error(error instanceof Error ? error.message : 'Failed to update star');
  }
};

export const archiveEmail = async (emailId: string): Promise<void> => {
  try {
    const id = await modifyOrThrow(emailId, { add: [], remove: [SYSTEM_LABEL.inbox] }, 'Failed to archive email');
    const state = useAppStore.getState();
    const labels = findEmail(id)?.labels ?? [];
    state.updateEmail(id, { labels: labels.filter((label) => label !== SYSTEM_LABEL.inbox) });
    state.setEmails('inbox', withoutEmail(state.emails.inbox, id));
    toast.success('Archived');
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Failed to archive email');
  }
};

export const deleteEmail = async (emailId: string): Promise<void> => {
  try {
    const id = await modifyOrThrow(emailId, { add: [SYSTEM_LABEL.trash], remove: [] }, 'Failed to delete email');
    const state = useAppStore.getState();
    state.setEmails('inbox', withoutEmail(state.emails.inbox, id));
    state.setEmails('sent', withoutEmail(state.emails.sent, id));
    state.setSelectedEmailId(null);
    toast.success('Moved to trash');
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Failed to delete email');
  }
};

export const markAsRead = async (emailId: string, isRead = true): Promise<void> => {
  try {
    const change = isRead ? { add: [], remove: [SYSTEM_LABEL.unread] } : { add: [SYSTEM_LABEL.unread], remove: [] };
    const id = await modifyOrThrow(emailId, change, MODIFY_FAILED);
    useAppStore.getState().updateEmail(id, { isUnread: !isRead });
  } catch (error) {
    logError(createGmailApiError({ userMessage: 'Failed to update email status.', ...errorDetails(error, MODIFY_FAILED) }));
  }
};
