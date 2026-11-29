import type { ComponentProps, CSSProperties } from 'react';
import { cn } from '@/lib/utils';

type ProgressProps = Omit<ComponentProps<'div'>, 'role' | 'children'> & {
  value: number;
  max: number;
};

const percentOf = (value: number, max: number): number => (max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0);

export function Progress({ value, max, className, ...props }: ProgressProps) {
  const style = { '--progress': `${percentOf(value, max)}%` } as CSSProperties;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      style={style}
      className={cn('h-1.5 overflow-hidden rounded bg-track', className)}
      {...props}
    >
      <div className="h-full w-(--progress) bg-accent-600" />
    </div>
  );
}
