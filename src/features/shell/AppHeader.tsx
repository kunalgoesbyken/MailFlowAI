import { Moon, Sun, RefreshCw, Sparkles } from 'lucide-react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { FilterBar } from '@/features/mail/filter/FilterBar';

type AppHeaderProps = {
  showFilterBar: boolean;
  isCopilotOpen: boolean;
  isSyncing: boolean;
  onToggleCopilot: () => void;
  onSync: () => void;
};

export function AppHeader({ showFilterBar, isCopilotOpen, isSyncing, onToggleCopilot, onSync }: AppHeaderProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-surface px-3 py-2 dark:border-neutral-800">
      {showFilterBar && (
        <div className="order-last min-w-0 basis-full sm:order-none sm:basis-0 sm:flex-1">
          <FilterBar />
        </div>
      )}

      <Button variant="ghost" size="icon" onClick={onSync} disabled={isSyncing} aria-label="Refresh" className="ml-auto">
        <RefreshCw className={cn(isSyncing && 'animate-spin')} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={onToggleCopilot}
        aria-label="Toggle assistant"
        aria-pressed={isCopilotOpen}
        className={cn(isCopilotOpen && 'bg-neutral-100 dark:bg-neutral-800')}
      >
        <Sparkles />
      </Button>
      <Button variant="ghost" size="icon" onClick={() => setTheme(isDark ? 'light' : 'dark')} aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
        {isDark ? <Sun /> : <Moon />}
      </Button>
    </header>
  );
}
