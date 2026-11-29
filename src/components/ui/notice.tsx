import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Notice({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      role="status"
      className={cn('flex shrink-0 items-center border-b border-warning-line bg-warning-surface px-4 py-1.5 text-xs text-warning-ink', className)}
      {...props}
    />
  );
}
