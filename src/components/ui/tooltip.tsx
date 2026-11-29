import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { createPortal } from "react-dom"

const SHOW_DELAY_MS = 400
const GAP_PX = 6
const EDGE_PX = 8

type TooltipProps = {
  label: string
  children: ReactNode
}

const placement = (anchor: DOMRect): CSSProperties => {
  const top = anchor.bottom + GAP_PX
  const isRightHalf = anchor.left + anchor.width / 2 > window.innerWidth / 2
  return isRightHalf
    ? { top, right: Math.max(EDGE_PX, window.innerWidth - anchor.right) }
    : { top, left: Math.max(EDGE_PX, anchor.left) }
}

export function Tooltip({ label, children }: TooltipProps) {
  const anchorRef = useRef<HTMLSpanElement>(null)
  const timerRef = useRef<number>(undefined)
  const [style, setStyle] = useState<CSSProperties | null>(null)

  const hide = () => {
    window.clearTimeout(timerRef.current)
    setStyle(null)
  }

  const showSoon = () => {
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      if (anchorRef.current) setStyle(placement(anchorRef.current.getBoundingClientRect()))
    }, SHOW_DELAY_MS)
  }

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  return (
    <span
      ref={anchorRef}
      className="inline-flex"
      onMouseEnter={showSoon}
      onMouseLeave={hide}
      onFocus={showSoon}
      onBlur={hide}
      onPointerDown={hide}
      onKeyDown={(event) => event.key === "Escape" && hide()}
    >
      {children}
      {style &&
        createPortal(
          <span
            role="tooltip"
            style={style}
            className="pointer-events-none fixed z-50 max-w-60 rounded bg-inverse-surface px-2 py-1 text-xs text-inverse-ink"
          >
            {label}
          </span>,
          document.body
        )}
    </span>
  )
}
