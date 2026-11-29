import type { ComponentProps } from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '@/lib/utils';

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'group inline-flex h-6 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-50 pointer-coarse:h-11',
        className
      )}
      {...props}
    >
      <span className="flex h-5 w-9 items-center rounded-full border-2 border-outline px-0.5 group-data-[state=checked]:border-accent-600 group-data-[state=checked]:bg-accent-600">
        <SwitchPrimitive.Thumb className="block size-3 rounded-full bg-outline data-[state=checked]:translate-x-4 data-[state=checked]:bg-on-accent" />
      </span>
    </SwitchPrimitive.Root>
  );
}
