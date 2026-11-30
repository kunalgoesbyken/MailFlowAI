import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const noticeVariants = cva('flex shrink-0 items-center px-4 py-2 text-sm', {
  variants: {
    variant: {
      warning: 'bg-warning-surface text-warning-ink',
      error: 'bg-error-surface text-error',
      success: 'bg-success-surface text-success',
      info: 'bg-surface-muted text-ink',
      inverse: 'focus-on-inverse bg-inverse-surface text-inverse-ink',
    },
  },
  defaultVariants: { variant: 'warning' },
});

type NoticeProps = Omit<ComponentProps<'div'>, 'role'> & VariantProps<typeof noticeVariants>;

export function Notice({ variant, className, ...props }: NoticeProps) {
  return <div role={variant === 'error' ? 'alert' : 'status'} className={cn(noticeVariants({ variant }), className)} {...props} />;
}
