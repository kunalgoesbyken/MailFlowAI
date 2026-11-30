import { WandSparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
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
    <IconButton
      icon={WandSparkles}
      label={aiMode ? 'Switch to plain search' : 'Search with AI'}
      aria-pressed={aiMode}
      onClick={toggle}
      className={cn(aiMode && 'bg-selected text-ink')}
    />
  );
}
