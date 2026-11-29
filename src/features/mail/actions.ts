import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { createGmailApiError, logError } from '@/lib/errors';
import { getMailService } from '@/features/flow/mail-service';
import { findEmail } from '@/features/flow/selection';

const STARRED = 'STARRED';

const messageOf = (error: unknown, fallback: string): string => (error instanceof Error ? error.message : fallback);

export const starEmail = async (emailId: string): Promise<void> => {
  try {
    const gmail = await getMailService();
    const state = useAppStore.getState();
    const labels = findEmail(emailId)?.labels ?? [];
    const isStarred = labels.includes(STARRED);
    await (isStarred ? gmail.modifyMessage(emailId, [], [STARRED]) : gmail.modifyMessage(emailId, [STARRED], []));
    state.updateEmail(emailId, { labels: isStarred ? labels.filter((label) => label !== STARRED) : [...labels, STARRED] });
    toast.success(isStarred ? 'Star removed' : 'Starred');
  } catch (error) {
    toast.error(messageOf(error, 'Failed to update star'));
  }
};

export const archiveEmail = async (emailId: string): Promise<void> => {
  try {
    await (await getMailService()).modifyMessage(emailId, [], ['INBOX']);
    useAppStore.getState().updateEmail(emailId, { labels: [] });
    toast.success('Archived');
  } catch (error) {
    toast.error(messageOf(error, 'Failed to archive email'));
  }
};

export const deleteEmail = async (emailId: string): Promise<void> => {
  try {
    await (await getMailService()).modifyMessage(emailId, ['TRASH'], []);
    useAppStore.getState().setSelectedEmailId(null);
    toast.success('Moved to trash');
  } catch (error) {
    toast.error(messageOf(error, 'Failed to delete email'));
  }
};

export const markAsRead = async (emailId: string, isRead = true): Promise<void> => {
  try {
    const gmail = await getMailService();
    await (isRead ? gmail.markAsRead(emailId) : gmail.markAsUnread(emailId));
    useAppStore.getState().updateEmail(emailId, { isUnread: !isRead });
  } catch (error) {
    logError(
      createGmailApiError({
        userMessage: 'Failed to update email status.',
        technicalMessage: messageOf(error, 'Failed to update email status'),
        originalError: error instanceof Error ? error : undefined,
      })
    );
  }
};
