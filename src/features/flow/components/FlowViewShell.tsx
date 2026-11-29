import type { ReactNode } from 'react';

type FlowViewShellProps = {
  title: string;
  note: string;
  children: ReactNode;
};

type FlowRowProps = {
  title: string;
  detail: string;
  status: ReactNode;
  children: ReactNode;
};

export function FlowViewShell({ title, note, children }: FlowViewShellProps) {
  return (
    <section aria-label={title} className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      <p className="shrink-0 border-t border-line px-4 py-2 text-xs text-ink-muted">{note}</p>
    </section>
  );
}

export function FlowRow({ title, detail, status, children }: FlowRowProps) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line-subtle px-4 py-3 text-sm hover:bg-hover">
      <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
        <p className="truncate font-medium">{title || '(no subject)'}</p>
        <p className="truncate text-xs text-ink-muted">{detail}</p>
      </div>
      {status}
      {children}
    </li>
  );
}
