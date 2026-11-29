import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type EmptyStateProps = Omit<ComponentProps<'div'>, 'title'> & {
  title: ReactNode;
  action?: ReactNode;
};

export function EmptyState({ title, children, action, className, ...props }: EmptyStateProps) {
  return (
    <div className={cn('flex h-full min-h-48 flex-col items-center justify-center gap-1 px-6 text-center text-sm text-ink-muted', className)} {...props}>
      <p className="font-medium text-ink">{title}</p>
      {children && <p className="max-w-md">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
