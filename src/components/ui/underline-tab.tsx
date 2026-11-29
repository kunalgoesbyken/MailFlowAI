import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

type UnderlineTabProps = Omit<ComponentProps<'button'>, 'role' | 'aria-selected'> & { selected: boolean };

export function UnderlineTab({ selected, className, ...props }: UnderlineTabProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={cn(
        'flex shrink-0 items-center gap-1.5 border-b-[3px] px-4 text-sm font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 pointer-coarse:min-h-11',
        selected
          ? 'border-accent-600 text-accent-600 dark:border-accent-400 dark:text-accent-400'
          : 'border-transparent text-neutral-600 dark:text-neutral-400',
        className
      )}
      {...props}
    />
  );
}
