import { Pencil } from 'lucide-react';
import { cn } from '@/lib/utils';
import { startCompose } from '@/features/mail/compose/start';

type ComposeButtonProps = {
  isCompact: boolean;
  className?: string;
};

export function ComposeButton({ isCompact, className }: ComposeButtonProps) {
  return (
    <button
      type="button"
      onClick={startCompose}
      aria-label="Compose"
      className={cn(
        'flex h-fab shrink-0 items-center justify-center gap-3 rounded-2xl bg-compose text-sm font-medium text-on-compose hover:bg-compose/80',
        isCompact ? 'w-fab' : 'px-6',
        className
      )}
    >
      <Pencil aria-hidden className="size-5" />
      <span className={cn(isCompact && 'sr-only')}>Compose</span>
    </button>
  );
}
