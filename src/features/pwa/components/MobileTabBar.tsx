import { Clock, Eraser, Hourglass, Inbox, PenSquare, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ViewType } from '@/types/email';
import { useFlowStore } from '@/features/flow/flow-store';
import { useAppStore } from '@/store';

const TABS = [
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'sent', label: 'Sent', icon: Send },
  { id: 'waiting', label: 'Waiting', icon: Hourglass },
  { id: 'snoozed', label: 'Snoozed', icon: Clock },
  { id: 'cleanup', label: 'Cleanup', icon: Eraser },
] as const satisfies readonly { id: ViewType; label: string; icon: unknown }[];

const BADGE_CAP = 99;

const badge = (count: number): string => (count > BADGE_CAP ? `${BADGE_CAP}+` : String(count));

type MobileTabBarProps = {
  currentView: ViewType;
  onViewChange: (view: ViewType) => void;
  onCompose: () => void;
  unreadCount: number;
};

export function MobileTabBar({ currentView, onViewChange, onCompose, unreadCount }: MobileTabBarProps) {
  const dueReminderCount = useFlowStore((state) => state.dueReminderCount);
  const showCompose = useAppStore((state) => !state.selectedEmailId && !state.compose.isOpen);
  const counts: Partial<Record<ViewType, number>> = { inbox: unreadCount, waiting: dueReminderCount };

  return (
    <>
      {showCompose && (
        <button
          type="button"
          onClick={onCompose}
          aria-label="Compose"
          className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent-600 text-white shadow-lg hover:bg-accent-700 lg:hidden"
        >
          <PenSquare className="h-5 w-5" />
        </button>
      )}
      <nav
        aria-label="Mailboxes"
        className="flex shrink-0 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-neutral-800 dark:bg-neutral-950 lg:hidden"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const count = counts[id] ?? 0;
          const isActive = currentView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onViewChange(id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px]',
                isActive ? 'font-medium text-accent-600 dark:text-accent-400' : 'text-neutral-500'
              )}
            >
              <Icon className="h-5 w-5" aria-hidden />
              <span className="truncate">{label}</span>
              {count > 0 && (
                <span className="absolute top-1.5 left-[calc(50%+0.5rem)] rounded-full bg-accent-600 px-1 text-[10px] leading-4 text-white tabular-nums">
                  {badge(count)}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
