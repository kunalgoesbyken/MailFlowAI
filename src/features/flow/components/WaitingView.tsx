import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/store';
import { useFlowStore } from '../flow-store';
import { buildNudgeDraft, countDueReminders, loadWaiting, stopWaiting, type WaitingEntry } from '../reminders';
import { FlowViewMessage, FlowViewShell } from './FlowViewShell';

dayjs.extend(relativeTime);

const NOTE =
  'Reminders are saved in this browser only and are checked while MailFlow is open. A thread leaves this list when someone else replies.';

export function WaitingView() {
  const [entries, setEntries] = useState<WaitingEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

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
    useAppStore.getState().setCompose({
      isOpen: true,
      ...buildNudgeDraft(entry.reminder),
      cc: '',
      bcc: '',
      isSending: false,
      isAIComposed: false,
    });
  }, []);

  const stop = useCallback(async (entry: WaitingEntry) => {
    try {
      await stopWaiting(entry.reminder.threadId);
      setEntries((current) => current?.filter((item) => item.reminder.threadId !== entry.reminder.threadId) ?? null);
    } catch {
      toast.error('Could not stop watching this conversation');
    }
  }, []);

  if (failed) return <FlowViewMessage title="Could not load this list">Check your connection and try again.</FlowViewMessage>;
  if (!entries) return <div aria-busy="true" className="p-4 text-sm text-neutral-500">Checking your sent conversations...</div>;

  return (
    <FlowViewShell title="Waiting on reply" note={NOTE}>
      {entries.length === 0 ? (
        <FlowViewMessage title="Nothing waiting on a reply">
          Choose a reminder when you send a message, or open a sent message and run Follow up if no reply from the command palette.
        </FlowViewMessage>
      ) : (
        <ul>
          {entries.map((entry) => {
            const { reminder } = entry;
            const isDue = reminder.remindAt <= Date.now();
            return (
              <li
                key={reminder.threadId}
                className="flex items-center gap-3 border-b border-neutral-100 px-4 py-3 text-sm dark:border-neutral-900"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{reminder.subject || '(no subject)'}</p>
                  <p className="truncate text-xs text-neutral-500">
                    To {reminder.to} - sent {dayjs(reminder.sentAt).fromNow()}
                    {entry.status === 'unknown' && ' - could not check for a reply'}
                  </p>
                </div>
                <span className={isDue ? 'shrink-0 text-xs font-medium text-amber-600' : 'shrink-0 text-xs text-neutral-500'}>
                  {isDue ? 'Follow-up due' : `Reminds ${dayjs(reminder.remindAt).fromNow()}`}
                </span>
                <Button variant="outline" size="sm" onClick={() => nudge(entry)}>
                  Nudge
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void stop(entry)}>
                  Stop watching
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </FlowViewShell>
  );
}
