import { useMemo } from 'react';
import { MoreVertical, RefreshCw } from 'lucide-react';
import type { Email, Folder } from '@/types/email';
import { cn } from '@/lib/utils';
import { formatCount } from '@/lib/format';
import { plural } from '@/lib/plural';
import { IconButton } from '@/components/ui/icon-button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MARK_READ, runBulkAction } from '@/features/bulk/actions';
import { BulkActions } from '@/features/bulk/components/BulkActions';
import { SelectAllBanner } from '@/features/bulk/components/SelectAllBanner';
import { SelectAllMenu } from '@/features/bulk/components/SelectAllMenu';
import { useMultiSelect } from '@/features/bulk/multi-select';
import { useSelectionOrder } from '@/features/bulk/useSelectionOrder';
import { useFolderRefresh } from '../useFolderRefresh';

type ListToolbarProps = {
  emails: Email[];
  folder: Folder | null;
  hasMore: boolean;
};

const rangeLabel = (count: number, hasMore: boolean): string => {
  if (count === 0) return '';
  const range = `${formatCount(1)}–${formatCount(count)}`;
  return `${range} of ${hasMore ? 'many' : formatCount(count)}`;
};

function MoreActions({ emails }: { emails: Email[] }) {
  const unread = emails.filter((email) => email.isUnread);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton icon={MoreVertical} label="More actions" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem disabled={unread.length === 0} onSelect={() => void runBulkAction(MARK_READ, unread)}>
          Mark all as read
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ListToolbar({ emails, folder, hasMore }: ListToolbarProps) {
  const ids = useMultiSelect((state) => state.ids);
  const selected = useMemo(() => emails.filter((email) => ids.has(email.id)), [emails, ids]);
  const { isSyncing, refresh } = useFolderRefresh(folder);
  const hasSelection = selected.length > 0;
  useSelectionOrder(emails);

  return (
    <>
      <div
        role="toolbar"
        aria-label={hasSelection ? 'Selected messages' : 'Message list actions'}
        className="flex h-12 shrink-0 items-center gap-1 border-b border-line px-2 md:px-4"
      >
        <SelectAllMenu emails={emails} selectedCount={selected.length} />
        {hasSelection ? (
          <>
            <span aria-live="polite" className="mx-2 shrink-0 text-sm tabular-nums">
              {plural(selected.length, 'message')} selected
            </span>
            <BulkActions selected={selected} />
          </>
        ) : (
          <>
            <IconButton
              icon={RefreshCw}
              label="Refresh"
              disabled={!folder || isSyncing}
              onClick={() => void refresh()}
              className={cn(isSyncing && '[&_svg]:animate-spin')}
            />
            <MoreActions emails={emails} />
          </>
        )}
        <span className="ml-auto shrink-0 pl-2 text-xs tabular-nums text-ink-muted max-md:hidden">
          {rangeLabel(emails.length, hasMore)}
        </span>
      </div>
      {folder && <SelectAllBanner folder={folder} visibleCount={emails.length} selectedCount={selected.length} />}
    </>
  );
}
