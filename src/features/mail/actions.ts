import { useAppStore } from '@/store';
import { createGmailApiError, logError } from '@/lib/errors';
import { runAction } from '@/features/bulk/actions';
import { archiveEmails, moveToInbox, setRead, setStarred, trashEmails } from '@/features/bulk/ops';
import { findEmail } from '@/features/flow/selection';
import type { Email } from '@/types/email';
import { isStarred } from './email-state';
import { errorDetails } from './mailbox';

const STATUS_UPDATE_FAILED = 'Modify failed';

type ReadOptions = { announce?: boolean };

const withEmail = async (emailId: string, act: (email: Email) => Promise<unknown>): Promise<void> => {
  const email = findEmail(emailId);
  if (email) await act(email);
};

export const starEmail = (emailId: string): Promise<void> =>
  withEmail(emailId, (email) => {
    const star = !isStarred(email);
    return runAction(() => setStarred([email], star), star ? 'Starred' : 'Star removed', 'Failed to update star');
  });

export const archiveEmail = (emailId: string): Promise<void> =>
  withEmail(emailId, (email) => runAction(() => archiveEmails([email]), 'Archived', 'Failed to archive email'));

export const deleteEmail = (emailId: string): Promise<void> =>
  withEmail(emailId, async (email) => {
    const trashed = await runAction(() => trashEmails([email]), 'Moved to trash', 'Failed to delete email');
    if (trashed) useAppStore.getState().setSelectedEmailId(null);
  });

export const moveEmailToInbox = (emailId: string): Promise<void> =>
  withEmail(emailId, (email) => runAction(() => moveToInbox([email]), 'Moved to inbox', 'Failed to move email'));

const markQuietly = async (email: Email, isRead: boolean): Promise<void> => {
  try {
    await setRead([email], isRead);
  } catch (error) {
    logError(createGmailApiError({ userMessage: 'Failed to update email status.', ...errorDetails(error, STATUS_UPDATE_FAILED) }));
  }
};

export const markAsRead = (emailId: string, isRead = true, { announce = true }: ReadOptions = {}): Promise<void> =>
  withEmail(emailId, async (email) => {
    if (!announce) return markQuietly(email, isRead);
    await runAction(() => setRead([email], isRead), isRead ? 'Marked as read' : 'Marked as unread', 'Failed to update email status');
  });
