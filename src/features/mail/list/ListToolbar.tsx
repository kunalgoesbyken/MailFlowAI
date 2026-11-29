import { useMemo } from 'react';
import { MoreVertical, RefreshCw } from 'lucide-react';
import type { Email, Folder } from '@/types/email';
import { cn } from '@/lib/utils';
import { plural } from '@/lib/plural';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MARK_READ, runBulkAction } from '@/features/bulk/actions';
import { BulkActions } from '@/features/bulk/components/BulkActions';
import { SelectAllMenu } from '@/features/bulk/components/SelectAllMenu';
import { useMultiSelect } from '@/features/bulk/multi-select';
import { useFolderRefresh } from '../useFolderRefresh';

type ListToolbarProps = {
  emails: Email[];
  folder: Folder | null;
  hasMore: boolean;
};

const numbers = new Intl.NumberFormat();

const rangeLabel = (count: number, hasMore: boolean): string => {
  if (count === 0) return '';
  const range = `${numbers.format(1)}–${numbers.format(count)}`;
  return hasMore ? `${range} of many` : range;
};

function MoreActions({ emails }: { emails: Email[] }) {
  const unread = emails.filter((email) => email.isUnread);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" title="More actions" aria-label="More actions">
          <MoreVertical />
        </Button>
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

  return (
    <div
      role="toolbar"
      aria-label={hasSelection ? 'Selected messages' : 'Message list actions'}
      className="flex h-12 shrink-0 items-center gap-1 border-b border-neutral-200 px-2 md:px-4 dark:border-neutral-800"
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
          <Button variant="ghost" size="icon" aria-label="Refresh" disabled={!folder || isSyncing} onClick={() => void refresh()}>
            <RefreshCw className={cn(isSyncing && 'animate-spin')} />
          </Button>
          <MoreActions emails={emails} />
        </>
      )}
      <span className="ml-auto shrink-0 pl-2 text-xs tabular-nums text-neutral-600 max-md:hidden dark:text-neutral-400">
        {rangeLabel(emails.length, hasMore)}
      </span>
    </div>
  );
}
