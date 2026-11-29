import type { ReactNode } from 'react';

export const SEARCH_FIELD_CLASS = 'h-full flex-1 rounded-full border-0 px-2';

export function SearchPill({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-12 min-w-0 flex-1 items-center gap-1 rounded-full bg-search pl-1 pr-2 focus-within:bg-surface focus-within:shadow-search md:max-w-[720px]">
      {children}
    </div>
  );
}
