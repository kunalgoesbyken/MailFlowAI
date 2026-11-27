import type { StoreName } from '@/features/flow/idb';
import type { Reminder } from '@/features/flow/reminder-store';
import { DEMO_REMINDERS } from './data';
import { DEMO_ACCOUNT } from './is-demo';

export const demoRecords = (now: number): Partial<Record<StoreName, Record<string, unknown>[]>> => ({
  reminders: DEMO_REMINDERS.map(
    (seed): Reminder => ({
      threadId: seed.threadId,
      account: DEMO_ACCOUNT,
      to: seed.to,
      subject: seed.subject,
      sentAt: now - seed.sentAgo,
      remindAt: now - seed.remindAgo,
    })
  ),
});
