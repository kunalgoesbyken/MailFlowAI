import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { formatFromNow } from '@/lib/format';
import { cn } from '@/lib/utils';
import { AWAITING_REPLY_LABEL, NEEDS_REPLY_LABEL } from '@/features/replies/constants';
import { TrackedReplies } from '@/features/replies/components/TrackedReplies';
import { useTrackedReplies } from '@/features/replies/useTrackedReplies';
import { useAppStore } from '@/store';
import { useFlowStore } from '../flow-store';
import { buildNudgeDraft, countDueReminders, loadWaiting, stopWaiting, type WaitingEntry } from '../reminders';
import { FlowRow, FlowViewShell } from './FlowViewShell';

const NOTE =
  'Reminders are saved in this browser, backed up in your Gmail, and checked while MailFlow is open. A thread leaves this list when someone else replies.';

const TRACKED_NOTE = ` Needs your reply and No reply yet come from the Gmail labels ${NEEDS_REPLY_LABEL} and ${AWAITING_REPLY_LABEL}.`;

export function WaitingView() {
  const [entries, setEntries] = useState<WaitingEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const tracked = useTrackedReplies();
  const reminderThreads = useMemo(() => new Set(entries?.map((entry) => entry.reminder.threadId)), [entries]);
  const awaiting = useMemo(
    () => tracked.awaiting.filter((email) => !reminderThreads.has(email.threadId)),
    [tracked.awaiting, reminderThreads]
  );

  useEffect(() => {
    let cancelled = false;
    loadWaiting()
      .then(async (loaded) => {
        const due = await countDueReminders();
        if (cancelled) return;
        setEntries(loaded);
        useFlowStore.getState().setDueReminderCount(due);
      })
      .catch((error) => {
        console.error('Failed to load waiting threads', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const nudge = useCallback((entry: WaitingEntry) => {
    useAppStore.getState().openCompose(buildNudgeDraft(entry.reminder));
  }, []);

  const stop = useCallback(async (entry: WaitingEntry) => {
    try {
      await stopWaiting(entry.reminder.threadId);
      setEntries((current) => current?.filter((item) => item.reminder.threadId !== entry.reminder.threadId) ?? null);
    } catch {
      toast.error('Could not stop watching this conversation');
    }
  }, []);

  if (failed) return <EmptyState title="Could not load this list">Check your connection and try again.</EmptyState>;
  if (!entries) return <div aria-busy="true" className="p-4 text-sm text-ink-muted">Checking your sent conversations...</div>;

  return (
    <FlowViewShell title="Waiting on reply" note={tracked.mode === 'on' ? `${NOTE}${TRACKED_NOTE}` : NOTE}>
      {entries.length === 0 && awaiting.length === 0 && tracked.needs.length === 0 ? (
        <EmptyState title="Nothing waiting on a reply">
          Choose a reminder when you send a message, or open a sent message and run Follow up if no reply from the command palette.
        </EmptyState>
      ) : (
        <>
          {entries.length > 0 && (
            <ul>
              {entries.map((entry) => {
                const { reminder } = entry;
                const isDue = reminder.remindAt <= Date.now();
                return (
                  <FlowRow
                    key={reminder.threadId}
                    title={reminder.subject}
                    detail={`To ${reminder.to} - sent ${formatFromNow(reminder.sentAt)}${entry.status === 'unknown' ? ' - could not check for a reply' : ''}`}
                    status={
                      <span className={cn('shrink-0 text-xs', isDue ? 'font-medium text-warning' : 'text-ink-muted')}>
                        {isDue ? 'Follow-up due' : `Reminds ${formatFromNow(reminder.remindAt)}`}
                      </span>
                    }
                  >
                    <Button variant="outline" size="sm" onClick={() => nudge(entry)}>
                      Nudge
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => void stop(entry)}>
                      Stop watching
                    </Button>
                  </FlowRow>
                );
              })}
            </ul>
          )}
          <TrackedReplies needs={tracked.needs} awaiting={awaiting} />
        </>
      )}
    </FlowViewShell>
  );
}
