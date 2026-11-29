import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { formatCount } from '@/lib/format';
import { SERIES } from './chart-kit';

const PERCENT = 100;
const MIN_BAR_PX = 2;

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
          <th scope="col" className="w-[30%] pb-1.5 pr-3 font-normal">
            {labelHeader}
          </th>
          <th scope="col" className="pb-1.5 pr-3 font-normal">
            {valueHeader}
          </th>
          {extraHeader && (
            <th scope="col" className="w-12 pb-1.5 pr-3 text-right font-normal">
              {extraHeader}
            </th>
          )}
          {hasAction && (
            <th scope="col" className="w-20 pb-1.5 font-normal">
              <span className="sr-only">Action</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="h-9 pointer-coarse:h-11 align-middle">
            <th scope="row" className="truncate py-1 pr-3 font-normal text-ink" title={row.title ?? row.label}>
              {row.label}
            </th>
            <td className="py-1 pr-3">
              <span className="flex items-center gap-2">
                <span aria-hidden className="flex h-2.5 min-w-0 flex-1 items-center">
                  <span
                    className={cn('h-full rounded-r', SERIES.received.swatch)}
                    style={{ width: `${max > 0 ? (row.value / max) * PERCENT : 0}%`, minWidth: row.value > 0 ? MIN_BAR_PX : 0 }}
                  />
                </span>
                <span className="w-9 shrink-0 text-right tabular-nums text-ink">{formatCount(row.value)}</span>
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
