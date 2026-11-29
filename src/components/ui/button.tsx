import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-[18px] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-accent-600 text-on-accent hover:bg-accent-700",
        tonal: "bg-selected text-neutral-900 hover:bg-selected/70 dark:text-neutral-100",
        outline: "border border-outline text-accent-600 hover:bg-hover",
        ghost: "text-neutral-600 hover:bg-hover dark:text-neutral-500",
        destructive: "bg-error text-on-error hover:bg-error/90",
      },
      size: {
        default: "h-10 px-6 pointer-coarse:h-11",
        sm: "h-8 px-3 text-xs pointer-coarse:h-11",
        icon: "size-10 pointer-coarse:size-11 [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size }), className)}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button }
