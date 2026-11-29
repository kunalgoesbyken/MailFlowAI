"use client";

import type { ComponentProps, FocusEvent, ReactNode } from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/utils";

const SHOW_DELAY_MS = 400;
const SKIP_DELAY_MS = 300;
const GAP_PX = 6;
const COLLISION_PADDING_PX = 8;

export function TooltipProvider(
  props: ComponentProps<typeof TooltipPrimitive.Provider>,
) {
  return (
    <TooltipPrimitive.Provider
      delayDuration={SHOW_DELAY_MS}
      skipDelayDuration={SKIP_DELAY_MS}
      disableHoverableContent
      {...props}
    />
  );
}

type TooltipProps = {
  label: string;
  children: ReactNode;
  side?: ComponentProps<typeof TooltipPrimitive.Content>["side"];
  className?: string;
};

const openOnlyForVisibleFocus = (event: FocusEvent<HTMLElement>) => {
  if (!event.currentTarget.matches(":focus-visible")) event.preventDefault();
};

export function Tooltip({
  label,
  children,
  side = "bottom",
  className,
}: TooltipProps) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild onFocus={openOnlyForVisibleFocus}>
        {children}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={GAP_PX}
          collisionPadding={COLLISION_PADDING_PX}
          className={cn(
            "pointer-events-none z-50 max-w-60 rounded bg-inverse-surface px-2 py-1 text-xs text-inverse-ink",
            className,
          )}
        >
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
