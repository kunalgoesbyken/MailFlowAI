import { useAppStore } from '@/store';
import { appendPage, mergeFirstPage } from '@/store/folder-pages';
import { getMailProvider } from '@/features/flow/mail-service';
import { createEmailFetchError, logError } from '@/lib/errors';
import type { MailReader } from '@/services/mail/ports';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { Scope } from '@/services/mail/types';
import type { Folder, FolderPage } from '@/types/email';

const PAGE_SIZE = 30;
const REFRESH_ATTEMPTS = 2;

const FOLDER_SCOPE: Record<Folder, Scope> = {
  inbox: { kind: 'system', label: SYSTEM_LABEL.inbox },
  sent: { kind: 'system', label: SYSTEM_LABEL.sent },
};

const NOTHING_LOADED: FolderPage = { emails: [], nextPageToken: null };

type LoadMode = 'refresh' | 'more';

export const errorDetails = (error: unknown, fallback: string) => ({
  technicalMessage: error instanceof Error ? error.message : fallback,
  originalError: error instanceof Error ? error : undefined,
});

const fetchFolderPage = async (reader: MailReader, folder: Folder, cursor?: string): Promise<FolderPage> => {
  const { items, cursor: nextPageToken } = await reader.list(FOLDER_SCOPE[folder], { limit: PAGE_SIZE, cursor });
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
    logError(createEmailFetchError({ userMessage: `Failed to load ${folder} emails.`, ...errorDetails(error, 'Fetch failed') }));
    useAppStore.getState().setFolderStatus(folder, 'error');
  }
};

export const refreshFolder = (folder: Folder): Promise<void> => loadFolder(folder, 'refresh');

export const loadMore = (folder: Folder): Promise<void> => loadFolder(folder, 'more');

export const loadThread = async (threadId: string): Promise<void> => {
  try {
    const { reader } = await getMailProvider();
    useAppStore.getState().setActiveThread(await reader.thread(threadId));
  } catch (error) {
    logError(createEmailFetchError({ userMessage: 'Failed to fetch thread.', ...errorDetails(error, 'Fetch failed') }));
  }
};
