import { useRef, type PointerEvent } from 'react';
import { cn } from '@/lib/utils';
import type { DayPoint } from '../compute';
import { formatAxis, formatCount, formatDay, formatWeekday } from '../format';
import { CHROME, MARK, SERIES, niceTicks, useChartCursor, useElementWidth, type SeriesKey } from './chart-kit';

const HEIGHT = 220;
const MARGIN = { top: 12, right: 88, bottom: 28, left: 44 };
const LABEL_MIN_GAP = 14;
const LABEL_OFFSET = 8;
const X_LABEL_BASELINE = 18;
const X_LABEL_EVERY = 7;
const X_LABEL_MIN_SPACING = 80;
const UNCOVERED_LABEL_MIN_WIDTH = 120;
const TOOLTIP_HALF_WIDTH = 72;
const SERIES_ORDER: SeriesKey[] = ['received', 'sent'];

const describeDay = (day: DayPoint): string =>
  day.covered
    ? `${formatWeekday(day.startMs)}: ${formatCount(day.received)} received, ${formatCount(day.sent)} sent`
    : `${formatWeekday(day.startMs)}: older than the scan`;

export function VolumeLegend() {
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-neutral-600 dark:text-neutral-400" aria-label="Legend">
      {SERIES_ORDER.map((key) => (
        <li key={key} className="flex items-center gap-1.5">
          <span aria-hidden className={cn('h-0.5 w-3 rounded-full', SERIES[key].swatch)} />
          {SERIES[key].label}
        </li>
      ))}
    </ul>
  );
}

export function VolumeChart({ days }: { days: DayPoint[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useElementWidth(ref);
  const cursor = useChartCursor(days.length);

  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const firstCovered = days.findIndex((day) => day.covered);
  const coveredDays = firstCovered === -1 ? [] : days.slice(firstCovered);
  const max = Math.max(0, ...coveredDays.flatMap((day) => [day.received, day.sent]));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const lastIndex = days.length - 1;

  const x = (index: number): number => MARGIN.left + (lastIndex > 0 ? (index / lastIndex) * plotWidth : plotWidth / 2);
  const y = (value: number): number => MARGIN.top + plotHeight - (value / top) * plotHeight;
  const step = lastIndex > 0 ? plotWidth / lastIndex : plotWidth;

  const path = (key: SeriesKey): string =>
    coveredDays.map((day, offset) => `${offset === 0 ? 'M' : 'L'}${x(firstCovered + offset)},${y(day[key])}`).join('');

  const handlePointer = (event: PointerEvent<SVGSVGElement>): void => {
    if (plotWidth <= 0 || days.length === 0) return;
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left - MARGIN.left;
    cursor.setActive(Math.min(lastIndex, Math.max(0, Math.round(offset / step))));
  };

  const last = coveredDays[coveredDays.length - 1];
  const endLabelsFit = last ? Math.abs(y(last.received) - y(last.sent)) >= LABEL_MIN_GAP : false;
  const uncoveredEnd = firstCovered === -1 ? MARGIN.left + plotWidth : x(firstCovered) - step / 2;
  const activeDay = cursor.active === null ? null : days[cursor.active];
  const labelEvery = X_LABEL_EVERY * Math.max(1, Math.ceil(X_LABEL_MIN_SPACING / (step * X_LABEL_EVERY)));

  return (
    <div
      ref={ref}
      tabIndex={0}
      role="group"
      aria-label="Daily mail volume, received and sent. Use the left and right arrow keys to read each day."
      onKeyDown={cursor.onKeyDown}
      onBlur={cursor.onBlur}
      className="relative w-full rounded-md focus-visible:outline-offset-2"
    >
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          aria-hidden
          className="block touch-none select-none"
          onPointerMove={handlePointer}
          onPointerDown={handlePointer}
          onPointerLeave={() => cursor.setActive(null)}
        >
          {firstCovered !== 0 && (
            <g>
              <rect
                x={MARGIN.left}
                y={MARGIN.top}
                width={Math.max(0, uncoveredEnd - MARGIN.left)}
                height={plotHeight}
                className={CHROME.uncovered}
              />
              {uncoveredEnd - MARGIN.left >= UNCOVERED_LABEL_MIN_WIDTH && (
                <text x={(MARGIN.left + uncoveredEnd) / 2} y={MARGIN.top + plotHeight / 2} textAnchor="middle" className={CHROME.tick}>
                  Older than the scan
                </text>
              )}
            </g>
          )}

          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={MARGIN.left}
                x2={MARGIN.left + plotWidth}
                y1={y(tick)}
                y2={y(tick)}
                strokeWidth={1}
                className={tick === 0 ? CHROME.baseline : CHROME.grid}
              />
              <text x={MARGIN.left - MARK.tickGap} y={y(tick)} dy="0.32em" textAnchor="end" className={CHROME.tick}>
                {formatAxis(tick)}
              </text>
            </g>
          ))}

          {days.map((day, index) =>
            (lastIndex - index) % labelEvery === 0 ? (
              <text
                key={day.startMs}
                x={x(index)}
                y={HEIGHT - MARGIN.bottom + X_LABEL_BASELINE}
                textAnchor={index === lastIndex ? 'end' : 'middle'}
                className={CHROME.tick}
              >
                {formatDay(day.startMs)}
              </text>
            ) : null
          )}

          {activeDay && (
            <line
              x1={x(cursor.active ?? 0)}
              x2={x(cursor.active ?? 0)}
              y1={MARGIN.top}
              y2={MARGIN.top + plotHeight}
              strokeWidth={1}
              className={CHROME.crosshair}
            />
          )}

          {SERIES_ORDER.map((key) => (
            <path
              key={key}
              d={path(key)}
              fill="none"
              strokeWidth={MARK.line}
              strokeLinejoin="round"
              strokeLinecap="round"
              className={SERIES[key].stroke}
            />
          ))}

          {last &&
            SERIES_ORDER.map((key) => (
              <g key={key}>
                <circle
                  cx={x(lastIndex)}
                  cy={y(last[key])}
                  r={MARK.dotRadius}
                  strokeWidth={MARK.ring}
                  className={cn(SERIES[key].fill, CHROME.ring)}
                />
                {endLabelsFit && (
                  <text x={x(lastIndex) + LABEL_OFFSET} y={y(last[key])} dy="0.32em" className={CHROME.label}>
                    {SERIES[key].label} {formatCount(last[key])}
                  </text>
                )}
              </g>
            ))}

          {activeDay?.covered &&
            SERIES_ORDER.map((key) => (
              <circle
                key={key}
                cx={x(cursor.active ?? 0)}
                cy={y(activeDay[key])}
                r={MARK.dotRadius}
                strokeWidth={MARK.ring}
                className={cn(SERIES[key].fill, CHROME.ring)}
              />
            ))}
        </svg>
      )}

      {activeDay && (
        <div
          className={CHROME.tooltip}
          style={{
            left: Math.min(Math.max(x(cursor.active ?? 0), TOOLTIP_HALF_WIDTH), width - TOOLTIP_HALF_WIDTH),
            top: MARGIN.top,
            transform: 'translateX(-50%)',
          }}
        >
          <p className="mb-1 text-neutral-500 dark:text-neutral-400">{formatWeekday(activeDay.startMs)}</p>
          {activeDay.covered ? (
            SERIES_ORDER.map((key) => (
              <p key={key} className="flex items-center gap-2">
                <span aria-hidden className={cn('h-0.5 w-3 rounded-full', SERIES[key].swatch)} />
                <span className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                  {formatCount(activeDay[key])}
                </span>
                <span className="text-neutral-500 dark:text-neutral-400">{SERIES[key].label}</span>
              </p>
            ))
          ) : (
            <p className="text-neutral-600 dark:text-neutral-300">Older than the scan</p>
          )}
        </div>
      )}

      <p aria-live="polite" className="sr-only">
        {activeDay ? describeDay(activeDay) : ''}
      </p>
    </div>
  );
}
