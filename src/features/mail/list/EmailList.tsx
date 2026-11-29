import { memo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Email, Folder, FolderPaginationState } from '@/types/email';
import { formatCount } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { useEnsureLabels } from '@/features/labels/useEnsureLabels';
import { FOLDER_META } from '../folders';
import { EmailRow } from './EmailRow';
import { ListToolbar } from './ListToolbar';
import { EmptyList, ListSkeleton } from './ListStates';
import { useRestoreRowFocus } from './useRestoreRowFocus';

type EmailListProps = {
  emails: Email[];
  selectedId: string | null;
  folder: Folder | null;
  paging?: { state: FolderPaginationState; onLoadMore: () => void };
};

const ESTIMATED_ROW_HEIGHT_PX = 40;
const OVERSCAN_ROWS = 40;

export const EmailList = memo(function EmailList({ emails, selectedId, folder, paging }: EmailListProps) {
  useEnsureLabels();
  const isLoading = paging?.state.status === 'loading';
  const hasMore = !!paging?.state.nextPageToken;
  const scrollerRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: emails.length,
    getScrollElement: () => scrollerRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT_PX,
    overscan: OVERSCAN_ROWS,
    getItemKey: (index) => emails[index].id,
  });
  useRestoreRowFocus(emails, virtualizer.scrollToIndex);
  const notice = folder ? FOLDER_META[folder].notice : undefined;

  return (
    <div className="flex h-full flex-col">
      <ListToolbar emails={emails} folder={folder} hasMore={hasMore} />
      {notice && <p className="border-b border-line-subtle px-4 py-2 text-center text-sm text-ink-muted">{notice}</p>}
      <div ref={scrollerRef} className="@container min-h-0 flex-1 overflow-y-auto">
        {isLoading && emails.length === 0 && <ListSkeleton />}
        {!isLoading && emails.length === 0 && <EmptyList />}
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((item) => (
            <div
              key={item.key}
              ref={virtualizer.measureElement}
              data-index={item.index}
              className="absolute inset-x-0"
              style={{ top: item.start }}
            >
              <EmailRow email={emails[item.index]} isSelected={selectedId === emails[item.index].id} />
            </div>
          ))}
        </div>
        {paging && hasMore && (
          <div className="p-3 text-center">
            <Button variant="outline" onClick={paging.onLoadMore} disabled={isLoading}>
              {isLoading ? 'Loading...' : `Load more (${formatCount(emails.length)} loaded)`}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
});
