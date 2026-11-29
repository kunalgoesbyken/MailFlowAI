import type { ComponentProps } from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Spinner } from "@/components/ui/spinner"

const buttonVariants = cva(
  "inline-flex min-h-6 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium disabled:pointer-events-none disabled:opacity-50 pointer-coarse:min-h-11 [&_svg]:pointer-events-none [&_svg]:size-4.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-accent-600 text-on-accent hover:bg-accent-700 focus-visible:outline-offset-2",
        tonal: "bg-selected text-ink hover:bg-selected/70",
        outline: "border border-outline text-accent-600 hover:bg-hover",
        ghost: "text-ink-muted hover:bg-hover",
        destructive: "bg-error text-on-error hover:bg-error/90 focus-visible:outline-offset-2",
        link: "text-inherit underline underline-offset-2 hover:bg-hover",
      },
      size: {
        default: "h-10 px-6",
        sm: "h-8 px-3 text-xs",
        inline: "px-1",
        icon: "size-10 pointer-coarse:size-11 [&_svg]:size-5",
        iconSm: "size-6 pointer-coarse:size-11 [&_svg]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
  }

function Button({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? children : (
        <>
          {loading && <Spinner />}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
