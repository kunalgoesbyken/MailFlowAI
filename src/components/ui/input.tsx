import type { ComponentProps } from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full pointer-coarse:h-11 rounded-lg border border-outline bg-transparent px-3 text-sm text-ink placeholder:text-ink-muted pointer-coarse:text-base focus-visible:border-accent-600 disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Input }
