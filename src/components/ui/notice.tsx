import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Notice({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      role="status"
      className={cn('flex shrink-0 items-center bg-warning-surface px-4 py-2 text-sm text-warning-ink', className)}
      {...props}
    />
  );
}
