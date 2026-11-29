import { useState, type ReactNode } from 'react';
import { Ellipsis, PenSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import { startCompose } from '@/features/mail/compose/start';
import { MoreSheet } from './MoreSheet';
import { MORE_VIEWS, TAB_BAR_VIEWS, formatBadge } from './views';
import { useNavBadges } from './useNavBadges';

type TabProps = {
  label: string;
  isActive: boolean;
  count?: number;
  onClick: () => void;
  haspopup?: boolean;
  children: ReactNode;
};

function Tab({ label, isActive, count = 0, onClick, haspopup, children }: TabProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      aria-haspopup={haspopup ? 'dialog' : undefined}
      className={cn(
        'relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs',
        isActive ? 'font-medium text-accent-600 dark:text-accent-400' : 'text-neutral-500'
      )}
    >
      {children}
      <span className="max-w-full truncate px-0.5">{label}</span>
      {count > 0 && (
        <span className="absolute top-1 left-[calc(50%+0.5rem)] rounded-full bg-accent-600 px-1 text-xs leading-4 text-on-accent tabular-nums">
          {formatBadge(count)}
        </span>
      )}
    </button>
  );
}

export function MobileTabBar() {
  const currentView = useAppStore((state) => state.currentView);
  const setCurrentView = useAppStore((state) => state.setCurrentView);
  const showCompose = useAppStore((state) => !state.selectedEmailId && !state.compose);
  const badges = useNavBadges();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const moreCount = MORE_VIEWS.reduce((total, { id }) => total + (badges[id]?.count ?? 0), 0);
  const isMoreActive = MORE_VIEWS.some(({ id }) => id === currentView);

  return (
    <>
      {showCompose && (
        <button
          type="button"
          onClick={startCompose}
          aria-label="Compose"
          className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent-600 text-on-accent shadow-lg hover:bg-accent-700 focus-visible:outline-offset-2 lg:hidden"
        >
          <PenSquare aria-hidden className="h-5 w-5" />
        </button>
      )}
      <nav
        aria-label="Mailboxes"
        className="flex shrink-0 border-t border-neutral-200 bg-surface pb-[env(safe-area-inset-bottom)] dark:border-neutral-800 lg:hidden"
      >
        {TAB_BAR_VIEWS.map(({ id, shortLabel, icon: Icon }) => (
          <Tab key={id} label={shortLabel} isActive={currentView === id} count={badges[id]?.count} onClick={() => setCurrentView(id)}>
            <Icon className="h-5 w-5" aria-hidden />
          </Tab>
        ))}
        <Tab label="More" isActive={isMoreActive} count={moreCount} onClick={() => setIsMoreOpen(true)} haspopup>
          <Ellipsis className="h-5 w-5" aria-hidden />
        </Tab>
      </nav>
      <MoreSheet open={isMoreOpen} onOpenChange={setIsMoreOpen} />
    </>
  );
}
