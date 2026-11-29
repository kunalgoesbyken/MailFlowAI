import type { ComponentProps, ElementType } from 'react';
import { cn } from '@/lib/utils';

const STAGGER_PERCENT = 6;
const SPAN_PERCENT = 60;

type RevealProps<Tag extends ElementType> = { as?: Tag; order?: number } & Omit<ComponentProps<Tag>, 'as' | 'order'>;

export function Reveal<Tag extends ElementType = 'div'>({ as, order = 0, className, style, ...props }: RevealProps<Tag>) {
  const Component: ElementType = as ?? 'div';
  const start = order * STAGGER_PERCENT;
  return (
    <Component
      className={cn('reveal', className)}
      style={{ animationRangeStart: `entry ${start}%`, animationRangeEnd: `entry ${start + SPAN_PERCENT}%`, ...style }}
      {...props}
    />
  );
}
