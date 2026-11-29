import type { FocusEvent } from 'react';
import { Search } from 'lucide-react';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import { useFlowStore } from '@/features/flow/flow-store';
import { NAV_VIEWS } from './nav';

const revealFocused = (event: FocusEvent<HTMLElement>): void => {
  event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};

export function MobileViewNav() {
  const currentView = useAppStore((state) => state.currentView);
  const setCurrentView = useAppStore((state) => state.setCurrentView);
  const openOverlay = useFlowStore((state) => state.openOverlay);

  return (
    <nav aria-label="Views" onFocus={revealFocused} className="flex shrink-0 scroll-px-3 gap-2 overflow-x-auto px-3 pb-2">
      {NAV_VIEWS.map(({ id, label, icon: Icon }) => (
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
  );
}
