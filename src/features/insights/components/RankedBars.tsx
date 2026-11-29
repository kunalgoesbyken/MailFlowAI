import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { formatCount } from '@/lib/format';
import { SERIES } from './chart-kit';

const PERCENT = 100;
const MIN_BAR_PX = 2;
const VALUE_ROOM = '3rem';

export type RankedRow = {
  key: string;
  label: string;
  title?: string;
  value: number;
  extra?: ReactNode;
  action?: ReactNode;
};

type RankedBarsProps = {
  caption: string;
  labelHeader: string;
  valueHeader: string;
  extraHeader?: string;
  rows: RankedRow[];
};

export function RankedBars({ caption, labelHeader, valueHeader, extraHeader, rows }: RankedBarsProps) {
  const max = Math.max(0, ...rows.map((row) => row.value));
  const hasAction = rows.some((row) => row.action);

  return (
    <table className="w-full table-fixed border-collapse text-left text-xs">
      <caption className="sr-only">{caption}</caption>
      <thead className="text-ink-muted">
        <tr>
          <th scope="col" className="w-[38%] pb-1.5 pr-3 font-normal">
            {labelHeader}
          </th>
          <th scope="col" className="pb-1.5 pr-3 font-normal">
            {valueHeader}
          </th>
          {extraHeader && (
            <th scope="col" className="w-16 pb-1.5 pr-3 text-right font-normal">
              {extraHeader}
            </th>
          )}
          {hasAction && (
            <th scope="col" className="w-24 pb-1.5 font-normal">
              <span className="sr-only">Action</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="align-middle">
            <th scope="row" className="truncate py-1 pr-3 font-normal text-ink" title={row.title ?? row.label}>
              {row.label}
            </th>
            <td className="py-1 pr-3">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn('h-2.5 shrink-0 rounded-r', SERIES.received.swatch)}
                  style={{
                    width: `calc(${max > 0 ? (row.value / max) * PERCENT : 0}% - ${VALUE_ROOM})`,
                    minWidth: row.value > 0 ? MIN_BAR_PX : 0,
                  }}
                />
                <span className="tabular-nums text-ink">{formatCount(row.value)}</span>
              </span>
            </td>
            {extraHeader && <td className="py-1 pr-3 text-right tabular-nums text-ink">{row.extra}</td>}
            {hasAction && <td className="py-1">{row.action}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
