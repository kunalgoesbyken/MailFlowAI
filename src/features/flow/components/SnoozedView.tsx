import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { requireAccount } from '../account';
import { unsnoozeNow } from '../snooze';
import { listSnoozed, type SnoozedRecord } from '../snooze-store';
import { formatWhen } from '../time-format';
import { FlowViewMessage, FlowViewShell } from './FlowViewShell';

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

  if (failed) return <FlowViewMessage title="Could not load snoozed emails">Snoozed items are kept in this browser's storage.</FlowViewMessage>;
  if (!records) return <div aria-busy="true" className="p-4 text-sm text-neutral-500">Loading...</div>;

  return (
    <FlowViewShell title="Snoozed" note={NOTE}>
      {records.length === 0 ? (
        <FlowViewMessage title="Nothing snoozed">Press h on an email to snooze it until later.</FlowViewMessage>
      ) : (
        <ul>
          {records.map((record) => (
            <li key={record.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-neutral-100 px-4 py-3 text-sm hover:bg-neutral-50 dark:border-neutral-900 dark:hover:bg-neutral-900">
              <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                <p className="truncate font-medium">{record.subject || '(no subject)'}</p>
                <p className="truncate text-xs text-neutral-500">From {record.from}</p>
              </div>
              <span className="shrink-0 text-xs text-neutral-500">Returns {formatWhen(record.wakeAt)}</span>
              <Button variant="outline" size="sm" onClick={() => void unsnooze(record)}>
                Unsnooze now
              </Button>
            </li>
          ))}
        </ul>
      )}
    </FlowViewShell>
  );
}
