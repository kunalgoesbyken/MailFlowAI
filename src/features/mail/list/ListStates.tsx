import { EmptyState } from '@/components/ui/empty-state';

const SKELETON_ROWS = 10;

export function EmptyList() {
  return <EmptyState title="No messages">Nothing here, or nothing matches your filters.</EmptyState>;
}

export function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading messages">
      {Array.from({ length: SKELETON_ROWS }, (_, i) => (
        <div key={i} className="flex h-row items-center gap-3 border-b border-line-subtle px-4">
          <div className="size-4 rounded-sm bg-track" />
          <div className="h-3 w-40 rounded-sm bg-track" />
          <div className="h-3 flex-1 rounded-sm bg-chip" />
        </div>
      ))}
    </div>
  );
}
