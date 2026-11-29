import { useAppStore } from '@/store';
import type { Email, Folder } from '@/types/email';
import { createEmailFetchError, logError } from '@/lib/errors';
import { getMailService } from '@/features/flow/mail-service';
import { mergeRefresh } from './refresh-merge';

const PAGE_SIZE = 30;

const FOLDER_LABEL: Record<Folder, string> = { inbox: 'INBOX', sent: 'SENT' };

const reportFetchError = (userMessage: string, error: unknown): void =>
  logError(
    createEmailFetchError({
      userMessage,
      technicalMessage: error instanceof Error ? error.message : userMessage,
      originalError: error instanceof Error ? error : undefined,
    })
  );

const fetchPage = async (folder: Folder, pageToken?: string): Promise<{ emails: Email[]; nextPageToken: string | null }> => {
  const gmail = await getMailService();
  const { messages, nextPageToken } = await gmail.listMessages([FOLDER_LABEL[folder]], PAGE_SIZE, pageToken);
  const full = messages?.length ? await gmail.getBatchMessages(messages.map((message) => message.id)) : [];
  return { emails: full.map((message) => gmail.parseMessage(message)), nextPageToken: nextPageToken ?? null };
};

export const refreshFolder = async (folder: Folder): Promise<void> => {
  const store = useAppStore.getState();
  if (store.pagination[folder].status === 'loading') return;
  store.setPagination(folder, { status: 'loading' });
  try {
    const page = await fetchPage(folder);
    const { emails, keptOlder } = mergeRefresh(useAppStore.getState().emails[folder], page.emails);
    const current = useAppStore.getState();
    current.setEmails(folder, emails);
    current.setPagination(folder, {
      nextPageToken: keptOlder ? current.pagination[folder].nextPageToken : page.nextPageToken,
      status: 'success',
      lastLoadedAt: Date.now(),
    });
  } catch (error) {
    reportFetchError(`Failed to fetch ${folder} emails.`, error);
    store.setPagination(folder, { status: 'error' });
  }
};

export const loadMoreFolder = async (folder: Folder): Promise<void> => {
  const store = useAppStore.getState();
  const { status, nextPageToken } = store.pagination[folder];
  if (status === 'loading' || !nextPageToken) return;
  store.setPagination(folder, { status: 'loading' });
  try {
    const page = await fetchPage(folder, nextPageToken);
    const current = useAppStore.getState();
    current.setEmails(folder, [...current.emails[folder], ...page.emails]);
    current.setPagination(folder, { nextPageToken: page.nextPageToken, status: 'success', lastLoadedAt: Date.now() });
  } catch (error) {
    reportFetchError(`Failed to load more ${folder} emails.`, error);
    store.setPagination(folder, { status: 'error' });
  }
};

export const loadThread = async (threadId: string): Promise<void> => {
  try {
    const gmail = await getMailService();
    useAppStore.getState().setActiveThread(await gmail.getThread(threadId));
  } catch (error) {
    reportFetchError('Failed to fetch thread.', error);
  }
};
