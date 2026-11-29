import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { appendPage, mergeFirstPage } from '@/store/folder-pages';
import { getMailService } from '@/features/flow/mail-service';
import { createEmailFetchError, createGmailApiError, logError } from '@/lib/errors';
import type { Email, Folder } from '@/types/email';

const PAGE_SIZE = 30;

const FOLDER_LABEL: Record<Folder, string> = { inbox: 'INBOX', sent: 'SENT' };

type LoadMode = 'refresh' | 'more';

const errorDetails = (error: unknown, fallback: string) => ({
  technicalMessage: error instanceof Error ? error.message : fallback,
  originalError: error instanceof Error ? error : undefined,
});

const loadFolder = async (folder: Folder, mode: LoadMode): Promise<void> => {
  const { pagination, setFolderStatus } = useAppStore.getState();
  const { status, nextPageToken } = pagination[folder];
  if (status === 'loading') return;
  if (mode === 'more' && nextPageToken === null) return;

  setFolderStatus(folder, 'loading');
  try {
    const gmail = await getMailService();
    const page = await gmail.listEmails([FOLDER_LABEL[folder]], PAGE_SIZE, mode === 'more' ? (nextPageToken ?? undefined) : undefined);
    const state = useAppStore.getState();
    const loaded = { emails: state.emails[folder], nextPageToken: state.pagination[folder].nextPageToken };
    state.setFolderPage(folder, mode === 'more' ? appendPage(loaded, page) : mergeFirstPage(loaded, page));
  } catch (error) {
    logError(createEmailFetchError({ userMessage: `Failed to load ${folder} emails.`, ...errorDetails(error, 'Fetch failed') }));
    useAppStore.getState().setFolderStatus(folder, 'error');
  }
};

export const refreshFolder = (folder: Folder): Promise<void> => loadFolder(folder, 'refresh');

export const loadMore = (folder: Folder): Promise<void> => loadFolder(folder, 'more');

const markAsRead = async (emailId: string, isRead = true): Promise<void> => {
  try {
    const gmail = await getMailService();
    await (isRead ? gmail.markAsRead(emailId) : gmail.markAsUnread(emailId));
    useAppStore.getState().updateEmail(emailId, { isUnread: !isRead });
  } catch (error) {
    logError(createGmailApiError({ userMessage: 'Failed to update email status.', ...errorDetails(error, 'Modify failed') }));
  }
};

const fetchThread = async (threadId: string): Promise<Email[]> => {
  const store = useAppStore.getState();
  store.setIsThreadLoading(true);
  try {
    const gmail = await getMailService();
    const thread = await gmail.getThread(threadId);
    useAppStore.getState().setActiveThread(thread);
    return thread;
  } catch (error) {
    logError(createEmailFetchError({ userMessage: 'Failed to fetch thread.', ...errorDetails(error, 'Fetch failed') }));
    return [];
  } finally {
    useAppStore.getState().setIsThreadLoading(false);
  }
};

const findLoaded = (emailId: string): Email | undefined => {
  const { inbox, sent } = useAppStore.getState().emails;
  return [...inbox, ...sent].find((email) => email.id === emailId);
};

const withoutEmail = (list: Email[], emailId: string): Email[] => list.filter((email) => email.id !== emailId);

const starEmail = async (emailId: string): Promise<void> => {
  const labels = findLoaded(emailId)?.labels ?? [];
  const isStarred = labels.includes('STARRED');
  try {
    const gmail = await getMailService();
    await gmail.modifyMessage(emailId, isStarred ? [] : ['STARRED'], isStarred ? ['STARRED'] : []);
    useAppStore
      .getState()
      .updateEmail(emailId, { labels: isStarred ? labels.filter((label) => label !== 'STARRED') : [...labels, 'STARRED'] });
    toast.success(isStarred ? 'Star removed' : 'Starred');
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Failed to update star');
  }
};

const archiveEmail = async (emailId: string): Promise<void> => {
  try {
    const gmail = await getMailService();
    await gmail.modifyMessage(emailId, [], ['INBOX']);
    const state = useAppStore.getState();
    const labels = findLoaded(emailId)?.labels ?? [];
    state.updateEmail(emailId, { labels: labels.filter((label) => label !== 'INBOX') });
    state.setEmails('inbox', withoutEmail(state.emails.inbox, emailId));
    toast.success('Archived');
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Failed to archive email');
  }
};

const deleteEmail = async (emailId: string): Promise<void> => {
  try {
    const gmail = await getMailService();
    await gmail.modifyMessage(emailId, ['TRASH'], []);
    const state = useAppStore.getState();
    state.setEmails('inbox', withoutEmail(state.emails.inbox, emailId));
    state.setEmails('sent', withoutEmail(state.emails.sent, emailId));
    state.setSelectedEmailId(null);
    toast.success('Moved to trash');
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Failed to delete email');
  }
};

const mailActions = {
  fetchSent: () => refreshFolder('sent'),
  loadMore,
  markAsRead,
  fetchThread,
  starEmail,
  archiveEmail,
  deleteEmail,
} as const;

export const useEmails = () => {
  const pagination = useAppStore((state) => state.pagination);
  return { ...mailActions, pagination };
};
