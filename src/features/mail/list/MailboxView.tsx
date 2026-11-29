import { useAppStore } from '@/store';
import { isFolder, type Email, type FolderPaginationState } from '@/types/email';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmBulkAction } from '@/features/bulk/components/ConfirmBulkAction';
import { loadMoreMatches, toPhrase } from '@/features/search/folder-matches';
import { useSearchStore } from '@/features/search/store';
import { loadMore } from '../mailbox';
import { EmailDetail } from '../detail/EmailDetail';
import { EmailList } from './EmailList';

type Paging = { state: FolderPaginationState; onLoadMore: () => void };

function useListPaging() {
  const view = useAppStore((state) => state.currentView);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const pagination = useAppStore((state) => state.pagination);
  const matches = useAppStore((state) => state.queryMatches);
  const phrase = useAppStore((state) => (isFolder(state.currentView) ? toPhrase(state.filters[state.currentView].query) : ''));
  const folder = !isSearchMode && isFolder(view) ? view : null;
  if (!folder) return { folder, paging: undefined };

  const isMatching = phrase !== '' && matches.folder === folder && matches.phrase === phrase;
  const paging: Paging = isMatching
    ? {
        state: { status: matches.loading ? 'loading' : 'success', nextPageToken: matches.nextPageToken, lastLoadedAt: null },
        onLoadMore: () => void loadMoreMatches(),
      }
    : { state: pagination[folder], onLoadMore: () => void loadMore(folder) };
  return { folder, paging };
}

function MailboxBody({ emails }: { emails: Email[] }) {
  const selectedEmailId = useAppStore((state) => state.selectedEmailId);
  const isReviewingSearch = useSearchStore((state) => state.draft !== null);
  const { folder, paging } = useListPaging();

  if (isReviewingSearch) {
    return <EmptyState title="Review your search">Check the search above, then press Search to see the results.</EmptyState>;
  }

  const selectedEmail = emails.find((email) => email.id === selectedEmailId);
  if (selectedEmail) return <EmailDetail key={selectedEmail.id} email={selectedEmail} />;

  return <EmailList emails={emails} selectedId={selectedEmailId} folder={folder} paging={paging} />;
}

export function MailboxView({ emails }: { emails: Email[] }) {
  return (
    <>
      <MailboxBody emails={emails} />
      <ConfirmBulkAction />
    </>
  );
}
