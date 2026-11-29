import { useAppStore } from '@/store';
import { appendPage, mergeFirstPage } from '@/store/folder-pages';
import { getMailProvider } from '@/features/flow/mail-service';
import { createEmailFetchError, logError } from '@/lib/errors';
import type { MailReader } from '@/services/mail/ports';
import type { Folder, FolderPage } from '@/types/email';
import { FOLDER_META } from './folders';

const PAGE_SIZE = 30;
const REFRESH_ATTEMPTS = 2;

const NOTHING_LOADED: FolderPage = { emails: [], nextPageToken: null };

type LoadMode = 'refresh' | 'more';

export const errorDetails = (error: unknown, fallback: string) => ({
  technicalMessage: error instanceof Error ? error.message : fallback,
  originalError: error instanceof Error ? error : undefined,
});

const fetchFolderPage = async (reader: MailReader, folder: Folder, cursor?: string): Promise<FolderPage> => {
  const { items, cursor: nextPageToken } = await reader.list(FOLDER_META[folder].scope, { limit: PAGE_SIZE, cursor });
  return { emails: items, nextPageToken };
};

const fetchSettledPage = async (folder: Folder, fetchPage: () => Promise<FolderPage>, attemptsLeft = REFRESH_ATTEMPTS): Promise<FolderPage> => {
  const before = useAppStore.getState().emails[folder];
  const page = await fetchPage();
  const changedMeanwhile = useAppStore.getState().emails[folder] !== before;
  return changedMeanwhile && attemptsLeft > 1 ? fetchSettledPage(folder, fetchPage, attemptsLeft - 1) : page;
};

const loadFolder = async (folder: Folder, mode: LoadMode): Promise<void> => {
  const { pagination, setFolderStatus } = useAppStore.getState();
  const { status, nextPageToken } = pagination[folder];
  if (status === 'loading') return;
  if (mode === 'more' && nextPageToken === null) return;

  setFolderStatus(folder, 'loading');
  try {
    const { reader } = await getMailProvider();
    const page =
      mode === 'more'
        ? await fetchFolderPage(reader, folder, nextPageToken ?? undefined)
        : await fetchSettledPage(folder, () => fetchFolderPage(reader, folder));
    const state = useAppStore.getState();
    const { lastLoadedAt, nextPageToken: loadedToken } = state.pagination[folder];
    const loaded = lastLoadedAt === null ? NOTHING_LOADED : { emails: state.emails[folder], nextPageToken: loadedToken };
    state.setFolderPage(folder, mode === 'more' ? appendPage(loaded, page) : mergeFirstPage(loaded, page));
  } catch (error) {
    logError(createEmailFetchError({ userMessage: `Failed to load ${FOLDER_META[folder].title} emails.`, ...errorDetails(error, 'Fetch failed') }));
    useAppStore.getState().setFolderStatus(folder, 'error');
  }
};

export const refreshFolder = (folder: Folder): Promise<void> => loadFolder(folder, 'refresh');

export const loadMore = (folder: Folder): Promise<void> => loadFolder(folder, 'more');

export const loadFolderUpTo = async (folder: Folder, limit: number): Promise<void> => {
  for (;;) {
    const { emails, pagination } = useAppStore.getState();
    if (pagination[folder].nextPageToken === null || emails[folder].length >= limit) return;
    const loadedBefore = emails[folder].length;
    await loadMore(folder);
    if (useAppStore.getState().emails[folder].length === loadedBefore) return;
  }
};

export const loadThread = async (threadId: string): Promise<void> => {
  try {
    const { reader } = await getMailProvider();
    useAppStore.getState().setActiveThread(await reader.thread(threadId));
  } catch (error) {
    logError(createEmailFetchError({ userMessage: 'Failed to fetch thread.', ...errorDetails(error, 'Fetch failed') }));
  }
};
