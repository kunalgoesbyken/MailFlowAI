import { useId, type ReactNode } from 'react';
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
    <figure
      aria-labelledby={titleId}
      className={cn('m-0 flex min-w-0 flex-col gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800', className)}
    >
      <figcaption className="flex flex-col gap-0.5">
        <h3 id={titleId} className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          {title}
        </h3>
        {subtitle && <p className="text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>}
      </figcaption>
      {children}
      {table && (
        <details className="text-xs text-neutral-600 dark:text-neutral-400">
          <summary className="w-fit cursor-pointer select-none rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100">
            Show as table
          </summary>
          <div className="mt-2 max-h-64 overflow-auto">{table}</div>
        </details>
      )}
    </figure>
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
        <tr className="border-b border-neutral-200 dark:border-neutral-800">
          {columns.map((column) => (
            <th key={column} scope="col" className="py-1 pr-3 font-medium">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="border-b border-neutral-100 last:border-0 dark:border-neutral-900">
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
