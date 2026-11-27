import { WandSparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { cancelTranslation } from '../run';
import { useSearchStore } from '../store';

export const useAiSearchMode = (): boolean => useSearchStore((state) => state.aiMode);

export function AiSearchToggle() {
  const aiMode = useSearchStore((state) => state.aiMode);
  const setAiMode = useSearchStore((state) => state.setAiMode);
  const focusAiSearch = useSearchStore((state) => state.focusAiSearch);

  const toggle = (): void => {
    if (aiMode) {
      cancelTranslation();
      setAiMode(false);
      return;
    }
    focusAiSearch();
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-pressed={aiMode}
      aria-label={aiMode ? 'Switch to plain search' : 'Search with AI'}
      title={aiMode ? 'Switch to plain search' : 'Search with AI: describe the mail in your own words'}
      className={cn(aiMode && 'bg-accent-50 text-accent-600 dark:bg-accent-600/20')}
    >
      <WandSparkles />
    </Button>
  );
}
