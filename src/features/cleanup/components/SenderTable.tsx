import { Archive, ExternalLink, MailCheck, MailMinus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import { plural } from '@/lib/plural';
import { senderLabel } from '@/lib/sender';
import type { BulkActionKind } from '../actions';
import { SORT_LABELS, isSenderSort, type SenderFilters, type SenderSort } from '../senders';
import type { SenderStats } from '../types';
import { resolveUnsubscribeAction } from '../unsubscribe';

type SenderTableProps = {
  senders: SenderStats[];
  filters: SenderFilters;
  sort: SenderSort;
  selected: ReadonlySet<string>;
  selectedCount: number;
  unsubscribed: ReadonlySet<string>;
  busy: boolean;
  onFiltersChange: (filters: SenderFilters) => void;
  onSortChange: (sort: SenderSort) => void;
  onToggle: (key: string) => void;
  onSelectAll: (keys: string[]) => void;
  onAction: (kind: BulkActionKind) => void;
  onUnsubscribeSelected: () => void;
  onUnsubscribe: (sender: SenderStats) => void;
};

const SORT_OPTIONS = Object.entries(SORT_LABELS).map(([value, label]) => ({ value, label }));

const UNSUBSCRIBE_LABELS = { 'one-click': 'Unsubscribe', mailto: 'Email to unsubscribe', page: 'Open unsubscribe page' };

const ROW_GRID =
  'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 sm:grid-cols-[auto_minmax(0,1fr)_4rem_4rem_3.5rem_4.5rem_11rem]';

const COLUMN_HEADERS = ['Emails', 'Unread', 'Read', 'Last'];

export function SenderTable({
  senders,
  filters,
  sort,
  selected,
  selectedCount,
  unsubscribed,
  busy,
  onFiltersChange,
  onSortChange,
  onToggle,
  onSelectAll,
  onAction,
  onUnsubscribeSelected,
  onUnsubscribe,
}: SenderTableProps) {
  const allSelected = senders.length > 0 && selectedCount === senders.length;

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2">
        <Input
          className="w-56"
          placeholder="Search senders"
          aria-label="Search senders"
          value={filters.query}
          onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
        />
        <label className="flex items-center gap-1.5 text-sm">
          <Checkbox
            checked={filters.unsubscribableOnly}
            onChange={(event) => onFiltersChange({ ...filters, unsubscribableOnly: event.target.checked })}
          />
          Can unsubscribe
        </label>
        <label className="flex items-center gap-1.5 text-sm">
          <Checkbox
            checked={filters.unreadOnly}
            onChange={(event) => onFiltersChange({ ...filters, unreadOnly: event.target.checked })}
          />
          Has unread
        </label>
        <Select
          aria-label="Sort senders"
          className="ml-auto"
          value={sort}
          onValueChange={(value) => isSenderSort(value) && onSortChange(value)}
          options={SORT_OPTIONS}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-muted px-4 py-2 text-sm">
        <label className="flex items-center gap-1.5">
          <Checkbox
            aria-label="Select all"
            indeterminate={selectedCount > 0 && !allSelected}
            checked={allSelected}
            onChange={(event) => onSelectAll(event.target.checked ? senders.map((sender) => sender.key) : [])}
          />
          {selectedCount > 0 ? `${selectedCount} selected` : 'Select all'}
        </label>
        {selectedCount > 0 && (
          <div className="ml-auto flex flex-wrap gap-1">
            <Button size="sm" variant="outline" disabled={busy} onClick={onUnsubscribeSelected}>
              <MailMinus /> Unsubscribe
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onAction('archive')}>
              <Archive /> Archive
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onAction('markRead')}>
              <MailCheck /> Mark read
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onAction('trash')}>
              <Trash2 /> Trash
            </Button>
          </div>
        )}
      </div>

      <div className={cn(ROW_GRID, 'hidden border-b border-line py-1.5 text-xs text-ink-muted sm:grid')}>
        <span aria-hidden className="size-6 pointer-coarse:size-11" />
        <span>Sender</span>
        {COLUMN_HEADERS.map((label) => (
          <span key={label} className="text-right">
            {label}
          </span>
        ))}
        <span aria-hidden />
      </div>

      <div>
        {senders.length === 0 ? (
          <EmptyState title="No senders match." />
        ) : (
          senders.map((sender) => {
            const action = resolveUnsubscribeAction(sender.unsubscribe);
            const lastReceived = sender.lastReceivedMs ? formatDate(sender.lastReceivedMs) : '';
            return (
              <div key={sender.key} className={cn(ROW_GRID, 'border-b border-line-subtle py-2 text-sm hover:bg-hover')}>
                <Checkbox
                  aria-label={`Select ${sender.email}`}
                  checked={selected.has(sender.key)}
                  onChange={() => onToggle(sender.key)}
                />
                <div className="min-w-0">
                  <p className="truncate font-medium">{senderLabel(sender)}</p>
                  <p className="truncate text-xs text-ink-muted">{sender.email}</p>
                </div>
                <p className="col-start-2 text-xs text-ink-muted sm:hidden">
                  {plural(sender.count, 'email')}, {sender.unreadCount} unread, {Math.round(sender.readRate * 100)}% read
                  {lastReceived && `, last ${lastReceived}`}
                </p>
                <span className="hidden text-right tabular-nums sm:block" title="Emails in the scanned range">
                  {sender.count}
                </span>
                <span className="hidden text-right tabular-nums text-ink-muted sm:block" title="Unread">
                  {sender.unreadCount}
                </span>
                <span className="hidden text-right tabular-nums text-ink-muted sm:block" title="Share of emails you have read">
                  {Math.round(sender.readRate * 100)}%
                </span>
                <span className="hidden text-right text-xs tabular-nums text-ink-muted sm:block">{lastReceived}</span>
                <div className="col-start-2 justify-self-start sm:col-start-auto sm:justify-self-end">
                  {unsubscribed.has(sender.key) ? (
                    <span className="text-xs text-ink-muted">Unsubscribed</span>
                  ) : action ? (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => onUnsubscribe(sender)}>
                      {action.kind === 'page' ? <ExternalLink /> : <MailMinus />}
                      {UNSUBSCRIBE_LABELS[action.kind]}
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
      <p className="border-t border-line px-4 py-1.5 text-xs text-ink-muted">Counts cover the scanned range only.</p>
    </div>
  );
}
