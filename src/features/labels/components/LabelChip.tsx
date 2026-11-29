import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

type LabelChipProps = {
  name: string;
  onRemove?: () => void;
  className?: string;
};

export function LabelChip({ name, onRemove, className }: LabelChipProps) {
  return (
    <span
      title={name}
      className={cn(
        'inline-flex h-5 min-w-0 max-w-40 items-center gap-0.5 rounded bg-neutral-200 px-1.5 text-xs font-normal text-neutral-700 dark:bg-neutral-700 dark:text-neutral-100',
        className
      )}
    >
      <bdi className="truncate">{name}</bdi>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove label ${name}`}
          className="-mr-1 flex size-5 shrink-0 items-center justify-center rounded hover:bg-neutral-300 pointer-coarse:size-11 pointer-coarse:-my-3 dark:hover:bg-neutral-600"
        >
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}
