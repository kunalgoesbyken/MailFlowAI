import type { FocusEvent } from 'react';
import { MessageSquareText, Search } from 'lucide-react';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import { AiCreditsIndicator } from '@/features/assistant/AiCreditsIndicator';
import { useFlowStore } from '@/features/flow/flow-store';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { NAV_VIEWS, isViewSupported } from './nav';

const revealFocused = (event: FocusEvent<HTMLElement>): void => {
  event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};

type MobileViewNavProps = { isCopilotOpen: boolean; onToggleCopilot: () => void };

export function MobileViewNav({ isCopilotOpen, onToggleCopilot }: MobileViewNavProps) {
  const currentView = useAppStore((state) => state.currentView);
  const setCurrentView = useAppStore((state) => state.setCurrentView);
  const openOverlay = useFlowStore((state) => state.openOverlay);
  const capabilities = useProviderCapabilities();

  return (
    <div className="flex shrink-0 items-center gap-2 pb-2 pl-3">
      <Button
        variant={isCopilotOpen ? 'tonal' : 'outline'}
        size="sm"
        aria-label="Toggle assistant"
        aria-pressed={isCopilotOpen}
        onClick={onToggleCopilot}
      >
        <MessageSquareText aria-hidden />
        <AiCreditsIndicator className="text-current" />
      </Button>
      <nav aria-label="Views" onFocus={revealFocused} className="flex min-w-0 flex-1 scroll-px-3 gap-2 overflow-x-auto pr-3">
        {NAV_VIEWS.filter(({ id }) => isViewSupported(id, capabilities)).map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            variant={currentView === id ? 'tonal' : 'outline'}
            size="sm"
            aria-current={currentView === id ? 'page' : undefined}
            onClick={() => setCurrentView(id)}
          >
            <Icon aria-hidden />
            {label}
          </Button>
        ))}
        <Button variant="outline" size="sm" onClick={() => openOverlay('palette')}>
          <Search aria-hidden />
          Commands
        </Button>
      </nav>
    </div>
  );
}
