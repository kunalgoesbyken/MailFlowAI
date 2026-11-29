import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const STAGGER_PERCENT = 6;
const SPAN_PERCENT = 60;

export function Reveal({ order = 0, className, style, ...props }: ComponentProps<'div'> & { order?: number }) {
  const start = order * STAGGER_PERCENT;
  return (
    <div
      className={cn('reveal', className)}
      style={{ animationRangeStart: `entry ${start}%`, animationRangeEnd: `entry ${start + SPAN_PERCENT}%`, ...style }}
      {...props}
    />
  );
}
