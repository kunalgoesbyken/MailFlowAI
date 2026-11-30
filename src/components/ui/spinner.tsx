import type { ComponentProps } from 'react';
import { Loader2 } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const spinnerVariants = cva('shrink-0 animate-spin', {
  variants: {
    size: {
      xs: 'size-3',
      sm: 'size-4',
      md: 'size-5',
    },
  },
  defaultVariants: { size: 'sm' },
});

type SpinnerProps = Omit<ComponentProps<typeof Loader2>, 'size'> & VariantProps<typeof spinnerVariants>;

export function Spinner({ size, className, ...props }: SpinnerProps) {
  return <Loader2 aria-hidden className={cn(spinnerVariants({ size }), className)} {...props} />;
}
