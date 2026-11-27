import { useCallback, useEffect, useState, type KeyboardEvent, type RefObject } from 'react';

export const SERIES = {
  received: {
    label: 'Received',
    stroke: 'stroke-[#257de0] dark:stroke-[#338ced]',
    fill: 'fill-[#257de0] dark:fill-[#338ced]',
    swatch: 'bg-[#257de0] dark:bg-[#338ced]',
  },
  sent: {
    label: 'Sent',
    stroke: 'stroke-[#f47230] dark:stroke-[#e76624]',
    fill: 'fill-[#f47230] dark:fill-[#e76624]',
    swatch: 'bg-[#f47230] dark:bg-[#e76624]',
  },
} as const;

export type SeriesKey = keyof typeof SERIES;

export const CHROME = {
  grid: 'stroke-[#e7e7e7] dark:stroke-[#303030]',
  baseline: 'stroke-[#c2c2c2] dark:stroke-[#474747]',
  ring: 'stroke-white dark:stroke-neutral-950',
  tick: 'fill-neutral-500 text-[11px] tabular-nums dark:fill-neutral-400',
  label: 'fill-neutral-700 text-[11px] tabular-nums dark:fill-neutral-300',
  uncovered: 'fill-neutral-100 dark:fill-neutral-900',
  crosshair: 'stroke-neutral-400 dark:stroke-neutral-500',
  tooltip:
    'pointer-events-none absolute z-10 min-w-32 rounded-md border border-black/10 bg-white px-2.5 py-1.5 text-xs shadow-sm dark:border-white/10 dark:bg-neutral-900',
} as const;

export const MARK = {
  line: 2,
  dotRadius: 4,
  ring: 2,
  barMax: 24,
  barRadius: 4,
  tickGap: 6,
} as const;

const NICE_STEPS = [1, 2, 5, 10];
const TARGET_TICKS = 4;

export const niceTicks = (max: number): number[] => {
  if (max <= 0) return [0, 1];
  const rough = max / TARGET_TICKS;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, (NICE_STEPS.find((candidate) => candidate * magnitude >= rough) ?? 10) * magnitude);
  const ticks: number[] = [];
  for (let value = 0; value < max + step; value += step) ticks.push(value);
  return ticks;
};

export const roundedTopBar = (x: number, y: number, width: number, height: number): string => {
  if (height <= 0) return '';
  const r = Math.min(MARK.barRadius, height, width / 2);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
};

export const useElementWidth = (ref: RefObject<HTMLElement | null>): number => {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
};

const KEY_STEPS: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (index, count) => Math.min(count - 1, index + 1),
  ArrowLeft: (index) => Math.max(0, index - 1),
  Home: () => 0,
  End: (_, count) => count - 1,
};

export const useChartCursor = (count: number) => {
  const [active, setActive] = useState<number | null>(null);

  const onKeyDown = useCallback(
    (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setActive(null);
        return;
      }
      const step = KEY_STEPS[event.key];
      if (!step || count === 0) return;
      event.preventDefault();
      setActive((current) => step(current ?? (event.key === 'ArrowLeft' ? count : -1), count));
    },
    [count]
  );

  return { active, setActive, onKeyDown, onBlur: () => setActive(null) };
};
