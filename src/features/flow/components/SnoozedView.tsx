import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { formatWhen } from '@/lib/format';
import { requireAccount } from '../account';
import { unsnoozeNow } from '../snooze';
import { listSnoozed, type SnoozedRecord } from '../snooze-store';
import { FlowRow, FlowViewShell } from './FlowViewShell';

const NOTE =
  'There is no server. Snoozed mail returns to your inbox when MailFlow is open at or after its wake time. Wake times are saved in this browser only.';

export function SnoozedView() {
  const [records, setRecords] = useState<SnoozedRecord[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => listSnoozed(requireAccount()))
      .then((loaded) => {
        if (!cancelled) setRecords(loaded);
      })
      .catch((error) => {
        console.error('Failed to load snoozed emails', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const unsnooze = useCallback(async (record: SnoozedRecord) => {
    try {
      await unsnoozeNow(record);
      setRecords((current) => current?.filter((item) => item.id !== record.id) ?? null);
    } catch {
      toast.error('Could not move this email back to your inbox');
    }
  }, []);

  if (failed) return <EmptyState title="Could not load snoozed emails">Snoozed items are kept in this browser's storage.</EmptyState>;
  if (!records) return <div aria-busy="true" className="p-4 text-sm text-ink-muted">Loading...</div>;

  return (
    <FlowViewShell title="Snoozed" note={NOTE}>
      {records.length === 0 ? (
        <EmptyState title="Nothing snoozed">Press h on an email to snooze it until later.</EmptyState>
      ) : (
        <ul>
          {records.map((record) => (
            <FlowRow
              key={record.id}
              title={record.subject}
              detail={`From ${record.from}`}
              status={<span className="shrink-0 text-xs text-ink-muted">Returns {formatWhen(record.wakeAt)}</span>}
            >
              <Button variant="outline" size="sm" onClick={() => void unsnooze(record)}>
                Unsnooze now
              </Button>
            </FlowRow>
          ))}
        </ul>
      )}
    </FlowViewShell>
  );
}
