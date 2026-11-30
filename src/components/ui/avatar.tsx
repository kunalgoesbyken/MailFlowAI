import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const avatarVariants = cva('flex shrink-0 select-none items-center justify-center rounded-full font-medium', {
  variants: {
    size: {
      sm: 'size-8 text-sm',
      md: 'size-10 text-base',
    },
  },
  defaultVariants: { size: 'md' },
});

type AvatarProps = Omit<ComponentProps<'span'>, 'children'> &
  VariantProps<typeof avatarVariants> & {
    initial: string;
    color?: string;
  };

export function Avatar({ initial, color, size, className, style, ...props }: AvatarProps) {
  return (
    <span
      aria-hidden
      style={color ? { backgroundColor: color, ...style } : style}
      className={cn(avatarVariants({ size }), color ? 'text-on-avatar' : 'bg-accent-600 text-on-accent', className)}
      {...props}
    >
      {initial}
    </span>
  );
}
