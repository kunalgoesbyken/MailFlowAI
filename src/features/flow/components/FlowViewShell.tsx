import type { ReactNode } from 'react';

type FlowViewShellProps = {
  title: string;
  note: string;
  children: ReactNode;
};

export function FlowViewShell({ title, note, children }: FlowViewShellProps) {
  return (
    <section aria-label={title} className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      <p className="shrink-0 border-t border-neutral-200 px-4 py-2 text-xs text-neutral-500 dark:border-neutral-800">{note}</p>
    </section>
  );
}

export function FlowViewMessage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center text-sm text-neutral-500">
      <p className="font-medium text-neutral-900 dark:text-neutral-100">{title}</p>
      <p>{children}</p>
    </div>
  );
}
