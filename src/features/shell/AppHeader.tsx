import type { ReactNode, RefObject } from 'react';
import { CircleHelp, MessageSquareText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFlowStore } from '@/features/flow/flow-store';
import { AiCreditsIndicator } from '@/features/assistant/AiCreditsIndicator';
import { ReauthNotice } from '@/features/auth/ReauthNotice';
import { DemoBanner } from '@/features/demo/components/DemoBanner';
import { FilterBar } from '@/features/mail/filter/FilterBar';
import { OfflineNotice } from '@/features/offline/OfflineNotice';
import { IconButton } from '@/components/ui/icon-button';
import { MenuButton } from './MenuButton';
import type { NavView } from './nav';
import { useThemeToggle } from './useThemeToggle';

type AppHeaderProps = {
  headerRef: RefObject<HTMLElement | null>;
  view: NavView;
  isMobile: boolean;
  isCopilotOpen: boolean;
  account: ReactNode;
  onToggleCopilot: () => void;
  onToggleMenu: () => void;
};

function ToolActions({ isCopilotOpen, onToggleCopilot }: Pick<AppHeaderProps, 'isCopilotOpen' | 'onToggleCopilot'>) {
  const theme = useThemeToggle();
  const openOverlay = useFlowStore((state) => state.openOverlay);

  return (
    <>
      <IconButton
        label="Toggle assistant"
        icon={MessageSquareText}
        aria-pressed={isCopilotOpen}
        onClick={onToggleCopilot}
        className={cn(isCopilotOpen && 'bg-selected')}
      />
      <AiCreditsIndicator className="mr-1" />
      <IconButton label={theme.label} icon={theme.icon} onClick={theme.toggle} />
      <IconButton label="Keyboard shortcuts" icon={CircleHelp} onClick={() => openOverlay('help')} />
    </>
  );
}

export function AppHeader({ headerRef, view, isMobile, isCopilotOpen, account, onToggleCopilot, onToggleMenu }: AppHeaderProps) {
  const leading = isMobile && <MenuButton onClick={onToggleMenu} />;

  return (
    <header ref={headerRef} className="shrink-0 pt-[env(safe-area-inset-top)]">
      <DemoBanner />
      <OfflineNotice />
      <ReauthNotice />
      <div className="flex items-center gap-2 px-3 py-2 md:h-16 md:px-4 md:py-0">
        {view.showsFilterBar ? (
          <FilterBar leading={leading} />
        ) : (
          <div className="flex h-12 min-w-0 flex-1 items-center gap-1">
            {leading}
            <span className="truncate px-2 text-lg">{view.label}</span>
          </div>
        )}

        {(!isMobile || account) && (
          <nav aria-label="App actions" className="flex shrink-0 items-center md:ml-auto">
            {!isMobile && <ToolActions isCopilotOpen={isCopilotOpen} onToggleCopilot={onToggleCopilot} />}
            {account}
          </nav>
        )}
      </div>
    </header>
  );
}
