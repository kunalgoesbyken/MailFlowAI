import { Search } from 'lucide-react';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import { useFlowStore } from '@/features/flow/flow-store';
import { NAV_VIEWS } from './nav';

export function MobileViewNav() {
  const currentView = useAppStore((state) => state.currentView);
  const setCurrentView = useAppStore((state) => state.setCurrentView);
  const openOverlay = useFlowStore((state) => state.openOverlay);

  return (
    <nav aria-label="Views" className="flex shrink-0 gap-2 overflow-x-auto px-3 pb-2">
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
