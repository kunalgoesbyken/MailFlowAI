import { useAppStore } from '@/store';
import type { ViewType } from '@/types/email';
import { useFlowStore } from '@/features/flow/flow-store';

export type NavBadge = { count: number; tone: 'neutral' | 'attention' };

export function useNavBadges(): Partial<Record<ViewType, NavBadge>> {
  const unread = useAppStore((state) => state.emails.inbox.filter((email) => email.isUnread).length);
  const dueReminders = useFlowStore((state) => state.dueReminderCount);
  return {
    inbox: { count: unread, tone: 'neutral' },
    waiting: { count: dueReminders, tone: 'attention' },
  };
}
