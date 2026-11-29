import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type SelectBoxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  indeterminate?: boolean;
};

const BOX =
  "relative shrink-0 cursor-pointer appearance-none rounded-full size-6 pointer-coarse:size-11 hover:bg-neutral-200/70 dark:hover:bg-neutral-700/60 " +
  "before:absolute before:left-1/2 before:top-1/2 before:size-[18px] before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-[2px] before:border-2 before:border-neutral-600 before:content-[''] dark:before:border-neutral-400 " +
  "checked:before:border-accent-600 checked:before:bg-accent-600 indeterminate:before:border-accent-600 indeterminate:before:bg-accent-600 " +
  "after:absolute after:left-1/2 after:top-1/2 after:hidden after:content-[''] after:border-on-accent " +
  "checked:after:block checked:after:h-[10px] checked:after:w-[5px] checked:after:-translate-x-1/2 checked:after:-translate-y-[62%] checked:after:rotate-45 checked:after:border-b-2 checked:after:border-r-2 " +
  "indeterminate:after:block indeterminate:after:h-0 indeterminate:after:w-[10px] indeterminate:after:-translate-x-1/2 indeterminate:after:-translate-y-1/2 indeterminate:after:border-b-2";

export function SelectBox({ indeterminate = false, className, ...props }: SelectBoxProps) {
  return (
    <input
      ref={(input) => {
        if (input) input.indeterminate = indeterminate;
      }}
      type="checkbox"
      className={cn(BOX, className)}
      {...props}
    />
  );
}
