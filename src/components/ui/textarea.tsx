import type { ComponentProps } from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "flex min-h-20 w-full rounded-lg border border-outline bg-transparent px-3 py-2 text-sm text-ink placeholder:text-ink-muted pointer-coarse:text-base focus-visible:border-accent-600 disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
