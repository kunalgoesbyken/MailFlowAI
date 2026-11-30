import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { MINUTE_MS } from '@/lib/time';
import { plural } from '@/lib/plural';
import { useIntervalWhenVisible } from '@/lib/use-interval-when-visible';
import { useAppStore } from '@/store';
import { useFlowStore } from './flow-store';
import { countDueReminders, notifyDueReminders } from './reminders';
import { wakeDueSnoozed } from './snooze';

const CHECK_INTERVAL_MS = MINUTE_MS;

export function useFlowBackground(): void {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const account = useAppStore((state) => state.user?.emailAddress);
  const enabled = isAuthenticated && Boolean(account);
  const running = useRef(false);

  const check = async (): Promise<void> => {
    if (running.current) return;
    running.current = true;
    try {
      const woken = await wakeDueSnoozed();
      if (woken > 0) {
        toast(`${plural(woken, 'snoozed email is', 'snoozed emails are')} back in your inbox`);
      }

      const due = await notifyDueReminders();
      if (due > 0) {
        toast(`${plural(due, 'sent email is', 'sent emails are')} still waiting for a reply`, {
          action: { label: 'View', onClick: () => useAppStore.getState().setCurrentView('waiting') },
        });
      }

      useFlowStore.getState().setDueReminderCount(await countDueReminders());
    } catch (error) {
      console.error('Flow background check failed', error);
    } finally {
      running.current = false;
    }
  };

  useEffect(() => {
    if (enabled) void check();
  }, [enabled, account]);

  useIntervalWhenVisible(() => void check(), CHECK_INTERVAL_MS, enabled);
}
