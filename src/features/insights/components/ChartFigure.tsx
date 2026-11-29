import { useId, type ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type ChartFigureProps = {
  title: string;
  subtitle?: ReactNode;
  table?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function ChartFigure({ title, subtitle, table, className, children }: ChartFigureProps) {
  const titleId = useId();

  return (
    <Card role="figure" aria-labelledby={titleId} className={cn('flex min-w-0 flex-col gap-3', className)}>
      <figcaption className="flex flex-col gap-0.5">
        <h3 id={titleId} className="text-sm font-medium text-ink">
          {title}
        </h3>
        {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
      </figcaption>
      {children}
      {table && (
        <details className="text-xs text-ink-muted">
          <summary className="w-fit cursor-pointer select-none rounded text-ink-muted hover:text-ink">
            Show as table
          </summary>
          <div className="mt-2 max-h-64 overflow-auto">{table}</div>
        </details>
      )}
    </Card>
  );
}

type DataTableProps = {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
};

export function DataTable({ caption, columns, rows }: DataTableProps) {
  return (
    <table className="w-full border-collapse text-left tabular-nums">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-line">
          {columns.map((column) => (
            <th key={column} scope="col" className="py-1 pr-3 font-medium">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="border-b border-line-subtle last:border-0">
            {row.map((cell, cellIndex) => (
              <td key={cellIndex} className="py-1 pr-3">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
