import { memo, useEffect } from 'react';
import type { Email, Folder, FolderPaginationState } from '@/types/email';
import { Button } from '@/components/ui/button';
import { useEnsureLabels } from '@/features/labels/useEnsureLabels';
import { focusOpenedRow } from '../row-focus';
import { EmailRow } from './EmailRow';
import { ListToolbar } from './ListToolbar';
import { EmptyState, ListSkeleton } from './ListStates';

type EmailListProps = {
  emails: Email[];
  selectedId: string | null;
  folder: Folder | null;
  paging?: { state: FolderPaginationState; onLoadMore: () => void };
};

export const EmailList = memo(function EmailList({ emails, selectedId, folder, paging }: EmailListProps) {
  useEnsureLabels();
  useEffect(focusOpenedRow, []);
  const isLoading = paging?.state.status === 'loading';
  const hasMore = !!paging?.state.nextPageToken;

  return (
    <div className="flex h-full flex-col">
      <ListToolbar emails={emails} folder={folder} hasMore={hasMore} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading && emails.length === 0 && <ListSkeleton />}
        {!isLoading && emails.length === 0 && <EmptyState />}
        {emails.map((email) => (
          <EmailRow key={email.id} email={email} isSelected={selectedId === email.id} />
        ))}
        {paging && hasMore && (
          <div className="p-3 text-center">
            <Button variant="outline" onClick={paging.onLoadMore} disabled={isLoading}>
              {isLoading ? 'Loading...' : `Load more (${emails.length.toLocaleString()} loaded)`}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
});
