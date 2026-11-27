import { useEffect } from 'react';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { useFlowStore } from './flow-store';
import { countDueReminders, notifyDueReminders } from './reminders';
import { wakeDueSnoozed } from './snooze';

const CHECK_INTERVAL_MS = 60_000;

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

export function useFlowBackground(): void {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const account = useAppStore((state) => state.user?.emailAddress);

  useEffect(() => {
    if (!isAuthenticated || !account) return;

    let running = false;

    const check = async () => {
      if (running) return;
      running = true;
      try {
        const woken = await wakeDueSnoozed();
        if (woken > 0) {
          toast(`${woken} snoozed ${plural(woken, 'email is', 'emails are')} back in your inbox`);
        }

        const due = await notifyDueReminders();
        if (due > 0) {
          toast(`${due} sent ${plural(due, 'email is', 'emails are')} still waiting for a reply`, {
            action: { label: 'View', onClick: () => useAppStore.getState().setCurrentView('waiting') },
          });
        }

        useFlowStore.getState().setDueReminderCount(await countDueReminders());
      } catch (error) {
        console.error('Flow background check failed', error);
      } finally {
        running = false;
      }
    };

    const checkWhenVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };

    void check();
    const interval = setInterval(() => void check(), CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', checkWhenVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', checkWhenVisible);
    };
  }, [isAuthenticated, account]);
}
