import { useAppStore } from '@/store';
import { appendPage, mergeFirstPage } from '@/store/folder-pages';
import { getMailService } from '@/features/flow/mail-service';
import { createEmailFetchError, logError } from '@/lib/errors';
import type { Folder } from '@/types/email';

const PAGE_SIZE = 30;

const FOLDER_LABEL: Record<Folder, string> = { inbox: 'INBOX', sent: 'SENT' };

type LoadMode = 'refresh' | 'more';

export const errorDetails = (error: unknown, fallback: string) => ({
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

export const loadThread = async (threadId: string): Promise<void> => {
  try {
    const gmail = await getMailService();
    useAppStore.getState().setActiveThread(await gmail.getThread(threadId));
  } catch (error) {
    logError(createEmailFetchError({ userMessage: 'Failed to fetch thread.', ...errorDetails(error, 'Fetch failed') }));
  }
};
