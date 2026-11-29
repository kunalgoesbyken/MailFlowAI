const SKELETON_ROWS = 10;

export function EmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 text-center text-sm text-neutral-500">
      <p className="font-medium text-neutral-900 dark:text-neutral-100">No messages</p>
      <p>Nothing here, or nothing matches your filters.</p>
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading messages">
      {Array.from({ length: SKELETON_ROWS }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-neutral-100 px-4 py-3 dark:border-neutral-900">
          <div className="h-4 w-4 rounded bg-neutral-200 dark:bg-neutral-800" />
          <div className="h-3 w-40 rounded bg-neutral-200 dark:bg-neutral-800" />
          <div className="h-3 flex-1 rounded bg-neutral-100 dark:bg-neutral-900" />
        </div>
      ))}
    </div>
  );
}
