import type { ComponentProps } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';

type ChipProps = Omit<ComponentProps<'button'>, 'aria-pressed'> & {
  pressed?: boolean;
};

export function Chip({ pressed, className, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'inline-flex min-h-6 items-center gap-1 rounded-full border px-3 text-xs font-medium disabled:pointer-events-none disabled:opacity-50 pointer-coarse:min-h-11',
        pressed ? 'border-transparent bg-selected text-ink hover:bg-selected/70' : 'border-outline text-ink hover:bg-hover',
        className
      )}
      {...props}
    />
  );
}

type TagProps = Omit<ComponentProps<'span'>, 'children'> & {
  name: string;
  onRemove?: () => void;
  removeLabel?: string;
};

export function Tag({ name, onRemove, removeLabel, className, ...props }: TagProps) {
  return (
    <span
      title={name}
      className={cn('inline-flex h-6 min-w-0 max-w-40 items-center gap-0.5 rounded bg-chip px-1.5 text-xs font-normal text-ink', className)}
      {...props}
    >
      <bdi className="truncate">{name}</bdi>
      {onRemove && (
        <IconButton
          size="sm"
          icon={X}
          label={removeLabel ?? `Remove ${name}`}
          onClick={onRemove}
          className="-mr-1 rounded hover:bg-chip-hover pointer-coarse:-my-3 [&_svg]:size-3"
        />
      )}
    </span>
  );
}
