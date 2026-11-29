import type { ReactNode, RefObject } from 'react';
import { CircleHelp, MessageSquareText, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { useFlowStore } from '@/features/flow/flow-store';
import { DemoBanner } from '@/features/demo/components/DemoBanner';
import { FilterBar } from '@/features/mail/filter/FilterBar';
import { OfflineNotice } from '@/features/offline/OfflineNotice';
import { IconButton } from '@/components/ui/icon-button';
import { MenuButton } from './MenuButton';
import type { NavView } from './nav';

type AppHeaderProps = {
  headerRef: RefObject<HTMLElement | null>;
  view: NavView;
  isMobile: boolean;
  isCopilotOpen: boolean;
  account: ReactNode;
  onToggleCopilot: () => void;
  onToggleMenu: () => void;
};

export function AppHeader({ headerRef, view, isMobile, isCopilotOpen, account, onToggleCopilot, onToggleMenu }: AppHeaderProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const openOverlay = useFlowStore((state) => state.openOverlay);
  const isDark = resolvedTheme === 'dark';
  const leading = isMobile && <MenuButton onClick={onToggleMenu} />;

  return (
    <header ref={headerRef} className="shrink-0">
      <DemoBanner />
      <OfflineNotice />
      <div className="flex items-center gap-2 px-3 py-2 md:h-16 md:px-4 md:py-0">
        {view.showsFilterBar ? (
          <FilterBar leading={leading} />
        ) : (
          <div className="flex h-12 min-w-0 flex-1 items-center gap-1">
            {leading}
            <span className="truncate px-2 text-lg">{view.label}</span>
          </div>
        )}

        <nav aria-label="App actions" className="flex shrink-0 items-center md:ml-auto">
          <IconButton
            label="Toggle assistant"
            icon={MessageSquareText}
            aria-pressed={isCopilotOpen}
            onClick={onToggleCopilot}
            className={cn(isCopilotOpen && 'bg-selected')}
          />
          <IconButton
            label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            icon={isDark ? Sun : Moon}
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
          />
          {!isMobile && <IconButton label="Keyboard shortcuts" icon={CircleHelp} onClick={() => openOverlay('help')} />}
          {!isMobile && account}
        </nav>
      </div>
    </header>
  );
}
