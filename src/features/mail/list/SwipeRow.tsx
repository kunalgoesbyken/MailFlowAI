import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { RowAction } from './RowActions';
import { useRowSwipe } from './useRowSwipe';

type SwipeRowProps = {
  action: Pick<RowAction, 'icon' | 'run'> | null;
  children: ReactNode;
};

export function SwipeRow({ action, children }: SwipeRowProps) {
  const { offset, isDragging, isArmed, handlers } = useRowSwipe(action?.run ?? null);
  const Icon = action?.icon;

  return (
    <div
      {...handlers}
      className={cn('relative', action && 'pointer-coarse:touch-pan-y pointer-coarse:touch-pinch-zoom pointer-coarse:overflow-x-clip')}
    >
      {Icon && offset !== 0 && (
        <div
          aria-hidden
          dir="ltr"
          className={cn('absolute inset-0 flex items-center bg-success px-6 text-on-accent', offset > 0 ? 'justify-start' : 'justify-end')}
        >
          <Icon className={cn('size-6', !isArmed && 'opacity-70')} />
        </div>
      )}
      <div className={cn(!isDragging && 'transition-transform duration-150')} style={offset ? { transform: `translateX(${offset}px)` } : undefined}>
        {children}
      </div>
    </div>
  );
}
