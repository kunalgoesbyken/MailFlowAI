import { useRef } from 'react';
import { cn } from '@/lib/utils';
import { formatAxis, formatCount, formatHour, formatHourRange } from '../format';
import { CHROME, MARK, SERIES, niceTicks, roundedTopBar, useChartCursor, useElementWidth } from './chart-kit';

const HEIGHT = 180;
const MARGIN = { top: 20, right: 8, bottom: 28, left: 44 };
const X_LABEL_EVERY = 6;
const X_LABEL_BASELINE = 18;
const CAP_LABEL_GAP = 6;
const BAR_SHARE = 0.6;
const TOOLTIP_HALF_WIDTH = 64;

const describeHour = (hour: number, count: number): string => `${formatHourRange(hour)}: ${formatCount(count)} received`;

export function HourChart({ hours }: { hours: number[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useElementWidth(ref);
  const cursor = useChartCursor(hours.length);

  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const max = Math.max(0, ...hours);
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const band = hours.length > 0 ? plotWidth / hours.length : 0;
  const barWidth = Math.min(MARK.barMax, band * BAR_SHARE);
  const peak = max > 0 ? hours.indexOf(max) : -1;

  const y = (value: number): number => MARGIN.top + plotHeight - (value / top) * plotHeight;
  const bandX = (hour: number): number => MARGIN.left + hour * band;
  const center = (hour: number): number => bandX(hour) + band / 2;

  const active = cursor.active;

  return (
    <div
      ref={ref}
      tabIndex={0}
      role="group"
      aria-label="Mail received by hour of day, in your local time. Use the left and right arrow keys to read each hour."
      onKeyDown={cursor.onKeyDown}
      onBlur={cursor.onBlur}
      className="relative w-full rounded-md focus-visible:outline-offset-2"
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden className="block select-none" onPointerLeave={() => cursor.setActive(null)}>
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

          {hours.map((count, hour) => {
            const barTop = y(count);
            return (
              <g key={hour} onPointerEnter={() => cursor.setActive(hour)} onPointerDown={() => cursor.setActive(hour)}>
                <rect x={bandX(hour)} y={MARGIN.top} width={band} height={plotHeight} fill="transparent" />
                <path
                  d={roundedTopBar(center(hour) - barWidth / 2, barTop, barWidth, MARGIN.top + plotHeight - barTop)}
                  className={cn(SERIES.received.fill, active !== null && active !== hour && 'opacity-50')}
                />
                {hour % X_LABEL_EVERY === 0 && (
                  <text x={center(hour)} y={HEIGHT - MARGIN.bottom + X_LABEL_BASELINE} textAnchor="middle" className={CHROME.tick}>
                    {formatHour(hour)}
                  </text>
                )}
                {hour === peak && (
                  <text x={center(hour)} y={barTop - CAP_LABEL_GAP} textAnchor="middle" className={CHROME.label}>
                    {formatCount(count)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {active !== null && (
        <div
          className={CHROME.tooltip}
          style={{
            left: Math.min(Math.max(center(active), TOOLTIP_HALF_WIDTH), width - TOOLTIP_HALF_WIDTH),
            top: 0,
            transform: 'translateX(-50%)',
          }}
        >
          <p className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{formatCount(hours[active])}</p>
          <p className="text-neutral-500 dark:text-neutral-400">{formatHourRange(active)}</p>
        </div>
      )}

      <p aria-live="polite" className="sr-only">
        {active !== null ? describeHour(active, hours[active]) : ''}
      </p>
    </div>
  );
}
