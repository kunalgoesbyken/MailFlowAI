import { memo } from 'react';
import type { Email, FolderPaginationState } from '@/types/email';
import { Button } from '@/components/ui/button';
import { BulkBar } from '@/features/bulk/components/BulkBar';
import { EmailRow } from './EmailRow';
import { EmptyState, ListSkeleton } from './ListStates';

type EmailListProps = {
  emails: Email[];
  selectedId: string | null;
  paging?: { state: FolderPaginationState; onLoadMore: () => void };
};

export const EmailList = memo(function EmailList({ emails, selectedId, paging }: EmailListProps) {
  const isLoading = paging?.state.status === 'loading';

  if (isLoading && emails.length === 0) return <ListSkeleton />;
  if (emails.length === 0) return <EmptyState />;

  return (
    <div className="h-full overflow-y-auto">
      <BulkBar emails={emails} />
      {emails.map((email) => (
        <EmailRow key={email.id} email={email} isSelected={selectedId === email.id} />
      ))}

      {!!paging?.state.nextPageToken && (
        <div className="p-3 text-center">
          <Button variant="outline" onClick={paging.onLoadMore} disabled={isLoading}>
            {isLoading ? 'Loading...' : `Load more (${emails.length.toLocaleString()} loaded)`}
          </Button>
        </div>
      )}
    </div>
  );
});
