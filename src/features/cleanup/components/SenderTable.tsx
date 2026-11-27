import { Archive, ExternalLink, MailCheck, MailMinus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/utils';
import type { BulkActionKind } from '../actions';
import { SORT_LABELS, type SenderFilters, type SenderSort } from '../senders';
import type { SenderStats } from '../types';
import { resolveUnsubscribeAction } from '../unsubscribe';

type SenderTableProps = {
  senders: SenderStats[];
  filters: SenderFilters;
  sort: SenderSort;
  selected: ReadonlySet<string>;
  unsubscribed: ReadonlySet<string>;
  busy: boolean;
  onFiltersChange: (filters: SenderFilters) => void;
  onSortChange: (sort: SenderSort) => void;
  onToggle: (email: string) => void;
  onSelectAll: (emails: string[]) => void;
  onAction: (kind: BulkActionKind) => void;
  onUnsubscribeSelected: () => void;
  onUnsubscribe: (sender: SenderStats) => void;
};

const UNSUBSCRIBE_LABELS = { 'one-click': 'Unsubscribe', mailto: 'Email to unsubscribe', page: 'Open unsubscribe page' };

export function SenderTable({
  senders,
  filters,
  sort,
  selected,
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
  const allSelected = senders.length > 0 && senders.every((sender) => selected.has(sender.email));

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 px-4 py-2 dark:border-neutral-800">
        <Input
          className="w-56"
          placeholder="Search senders"
          aria-label="Search senders"
          value={filters.query}
          onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
        />
        <label className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={filters.unsubscribableOnly}
            onChange={(event) => onFiltersChange({ ...filters, unsubscribableOnly: event.target.checked })}
          />
          Can unsubscribe
        </label>
        <label className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={filters.unreadOnly}
            onChange={(event) => onFiltersChange({ ...filters, unreadOnly: event.target.checked })}
          />
          Has unread
        </label>
        <select
          aria-label="Sort senders"
          className="ml-auto h-9 rounded-md border border-neutral-200 bg-white px-2 text-sm dark:border-neutral-800 dark:bg-neutral-950"
          value={sort}
          onChange={(event) => onSortChange(event.target.value as SenderSort)}
        >
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-4 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900/40">
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={(event) => onSelectAll(event.target.checked ? senders.map((sender) => sender.email) : [])}
          />
          {selected.size > 0 ? `${selected.size} selected` : 'Select all'}
        </label>
        {selected.size > 0 && (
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

      <div className="min-h-0 flex-1 overflow-y-auto">
        {senders.length === 0 ? (
          <p className="p-6 text-center text-sm text-neutral-500">No senders match.</p>
        ) : (
          senders.map((sender) => {
            const action = resolveUnsubscribeAction(sender.unsubscribe);
            return (
              <div
                key={sender.email}
                className="flex items-center gap-3 border-b border-neutral-100 px-4 py-2 text-sm dark:border-neutral-900"
              >
                <input
                  type="checkbox"
                  aria-label={`Select ${sender.email}`}
                  checked={selected.has(sender.email)}
                  onChange={() => onToggle(sender.email)}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{sender.name || sender.email}</p>
                  <p className="truncate text-xs text-neutral-500">{sender.email}</p>
                </div>
                <span className="w-16 text-right tabular-nums" title="Emails in the scanned range">
                  {sender.count}
                </span>
                <span className="w-16 text-right tabular-nums text-neutral-500" title="Unread">
                  {sender.unreadCount}
                </span>
                <span className="hidden w-14 text-right tabular-nums text-neutral-500 sm:block" title="Share of emails you have read">
                  {Math.round(sender.readRate * 100)}%
                </span>
                <span className="hidden w-16 text-right text-xs tabular-nums text-neutral-500 md:block">
                  {sender.lastReceivedMs ? formatDate(new Date(sender.lastReceivedMs)) : ''}
                </span>
                <div className="w-44 text-right">
                  {unsubscribed.has(sender.email) ? (
                    <span className="text-xs text-neutral-500">Unsubscribed</span>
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
      <p className="border-t border-neutral-200 px-4 py-1.5 text-xs text-neutral-500 dark:border-neutral-800">
        Columns: emails, unread, read share, last received. Counts cover the scanned range only.
      </p>
    </div>
  );
}
