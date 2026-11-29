const SKELETON_ROWS = 10;

export function EmptyState() {
  return (
    <div className="flex h-full min-h-48 flex-col items-center justify-center gap-1 px-4 text-center text-sm text-neutral-600 dark:text-neutral-400">
      <p>No messages</p>
      <p>Nothing here, or nothing matches your filters.</p>
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading messages">
      {Array.from({ length: SKELETON_ROWS }, (_, i) => (
        <div key={i} className="flex h-10 items-center gap-3 border-b border-neutral-200/70 px-4 dark:border-neutral-800/70">
          <div className="size-4 rounded-sm bg-neutral-200 dark:bg-neutral-800" />
          <div className="h-3 w-40 rounded-sm bg-neutral-200 dark:bg-neutral-800" />
          <div className="h-3 flex-1 rounded-sm bg-neutral-100 dark:bg-neutral-900" />
        </div>
      ))}
    </div>
  );
}
