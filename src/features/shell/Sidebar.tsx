import { PenSquare, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/Logo';
import { useFlowStore } from '@/features/flow/flow-store';
import { getModifierKey } from '@/features/flow/shortcuts';
import { isDemoMode } from '@/features/demo/is-demo';
import { startCompose } from '@/features/mail/compose/start';
import { DemoAccountPanel } from '@/features/demo/components/DemoAccountPanel';
import { LabelsSection } from '@/features/labels/components/LabelsSection';
import { AccountSwitcher } from '@/features/accounts/components/AccountSwitcher';
import { NAV_VIEWS, formatBadge } from './nav';
import { useNavBadges } from './useNavBadges';

const NAV_ITEM = 'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm';
const IDLE_ITEM = 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900';

export function Sidebar() {
  const currentView = useAppStore((state) => state.currentView);
  const setCurrentView = useAppStore((state) => state.setCurrentView);
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const openOverlay = useFlowStore((state) => state.openOverlay);
  const badges = useNavBadges();

  return (
    <aside aria-label="Mailboxes" className="hidden w-56 shrink-0 flex-col border-r border-neutral-200 bg-surface p-3 dark:border-neutral-800 lg:flex">
      <Logo withWordmark className="px-2 pb-3 pt-1 text-sm" />

      <Button onClick={startCompose} className="mb-3 justify-start">
        <PenSquare />
        Compose
        <kbd className="ml-auto text-xs opacity-70">c</kbd>
      </Button>

      <nav className="flex flex-col gap-0.5">
        {NAV_VIEWS.map(({ id, label, icon: Icon }) => {
          const badge = badges[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => setCurrentView(id)}
              aria-current={currentView === id ? 'page' : undefined}
              className={cn(NAV_ITEM, currentView === id ? 'bg-neutral-100 font-medium dark:bg-neutral-800' : IDLE_ITEM)}
            >
              <Icon aria-hidden className="h-4 w-4" />
              <span className="flex-1 text-left">{label}</span>
              {!!badge?.count && (
                <span
                  className={cn(
                    'text-xs tabular-nums',
                    badge.tone === 'attention' ? 'text-warning' : 'text-neutral-500'
                  )}
                >
                  {formatBadge(badge.count)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {isAuthenticated ? <LabelsSection /> : <div className="flex-1" />}

      <button type="button" onClick={() => openOverlay('palette')} className={cn(NAV_ITEM, IDLE_ITEM, 'mb-3')}>
        <Search aria-hidden className="h-4 w-4" />
        <span className="flex-1 text-left">Commands</span>
        <kbd className="text-xs opacity-70">{getModifierKey()} K</kbd>
      </button>

      {isDemoMode() ? <DemoAccountPanel /> : <AccountSwitcher />}
    </aside>
  );
}
