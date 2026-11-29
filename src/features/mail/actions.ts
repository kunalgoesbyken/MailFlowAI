import { useAppStore } from '@/store';
import { createGmailApiError, logError } from '@/lib/errors';
import { runAction } from '@/features/bulk/actions';
import { archiveEmails, changeLabels, setRead, trashEmails } from '@/features/bulk/ops';
import { findEmail } from '@/features/flow/selection';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { Email } from '@/types/email';
import { isStarred } from './email-state';
import { errorDetails } from './mailbox';

const STATUS_UPDATE_FAILED = 'Modify failed';

const STAR_CHANGE = { add: [SYSTEM_LABEL.starred], remove: [] };
const UNSTAR_CHANGE = { add: [], remove: [SYSTEM_LABEL.starred] };

const withEmail = async (emailId: string, act: (email: Email) => Promise<unknown>): Promise<void> => {
  const email = findEmail(emailId);
  if (email) await act(email);
};

export const starEmail = (emailId: string): Promise<void> =>
  withEmail(emailId, (email) => {
    const star = !isStarred(email);
    return runAction(() => changeLabels([email], star ? STAR_CHANGE : UNSTAR_CHANGE), star ? 'Starred' : 'Star removed', 'Failed to update star');
  });

export const archiveEmail = (emailId: string): Promise<void> =>
  withEmail(emailId, (email) => runAction(() => archiveEmails([email]), 'Archived', 'Failed to archive email'));

export const deleteEmail = (emailId: string): Promise<void> =>
  withEmail(emailId, async (email) => {
    const trashed = await runAction(() => trashEmails([email]), 'Moved to trash', 'Failed to delete email');
    if (trashed) useAppStore.getState().setSelectedEmailId(null);
  });

export const markAsRead = (emailId: string, isRead = true): Promise<void> =>
  withEmail(emailId, async (email) => {
    try {
      await setRead([email], isRead);
    } catch (error) {
      logError(createGmailApiError({ userMessage: 'Failed to update email status.', ...errorDetails(error, STATUS_UPDATE_FAILED) }));
    }
  });
