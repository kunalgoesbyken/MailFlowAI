import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { formatWhen } from '@/lib/format';
import { requireAccount } from '../account';
import { listUnscheduledSnoozed, unsnoozeNow, type UnscheduledSnooze } from '../snooze';
import { listSnoozed, type SnoozedRecord } from '../snooze-store';
import { FlowRow, FlowViewShell } from './FlowViewShell';

const NOTE =
  'There is no server. Snoozed mail returns to your inbox when MailFlow is open at or after its wake time. Wake times are saved in this browser and backed up in your Gmail, so a new device gets them back.';

type Loaded = { scheduled: SnoozedRecord[]; unscheduled: UnscheduledSnooze[] };

const loadSnoozed = async (): Promise<Loaded> => {
  const scheduled = await listSnoozed(requireAccount());
  const unscheduled = await listUnscheduledSnoozed(scheduled).catch((error: unknown) => {
    console.warn('Could not look for snoozed mail without a wake time', error);
    return [];
  });
  return { scheduled, unscheduled };
};

export function SnoozedView() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadSnoozed()
      .then((result) => {
        if (!cancelled) setLoaded(result);
      })
      .catch((error) => {
        console.error('Failed to load snoozed emails', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const unsnooze = useCallback(async (item: { id: string }) => {
    try {
      await unsnoozeNow(item);
      setLoaded((current) =>
        current && {
          scheduled: current.scheduled.filter(({ id }) => id !== item.id),
          unscheduled: current.unscheduled.filter(({ id }) => id !== item.id),
        }
      );
    } catch {
      toast.error('Could not move this email back to your inbox');
    }
  }, []);

  if (failed) return <EmptyState title="Could not load snoozed emails">Snoozed items are kept in this browser's storage.</EmptyState>;
  if (!loaded) return <div aria-busy="true" className="p-4 text-sm text-ink-muted">Loading...</div>;

  const { scheduled, unscheduled } = loaded;

  return (
    <FlowViewShell title="Snoozed" note={NOTE}>
      {scheduled.length + unscheduled.length === 0 ? (
        <EmptyState title="Nothing snoozed">Press h on an email to snooze it until later.</EmptyState>
      ) : (
        <ul>
          {scheduled.map((record) => (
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
          {unscheduled.map((item) => (
            <FlowRow
              key={item.id}
              title={item.subject}
              detail={`From ${item.from}`}
              status={<span className="shrink-0 text-xs text-ink-muted">No wake time saved</span>}
            >
              <Button variant="outline" size="sm" onClick={() => void unsnooze(item)}>
                Unsnooze now
              </Button>
            </FlowRow>
          ))}
        </ul>
      )}
    </FlowViewShell>
  );
}
