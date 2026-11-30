import { Button } from '@/components/ui/button';
import type { ActivityItem } from '../store';

type ActivityListProps = {
  items: ActivityItem[];
  onUndo: (id: string) => void;
};

export function ActivityList({ items, onUndo }: ActivityListProps) {
  if (items.length === 0) return null;

  return (
    <details className="mb-2 text-xs text-ink-muted">
      <summary className="cursor-pointer select-none py-1">Activity this session</summary>
      <ul aria-label="Assistant activity" className="max-h-32 space-y-1 overflow-y-auto">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-2">
            <span dir="auto" className="min-w-0 truncate">
              {item.text}
            </span>
            {item.revert &&
              (item.undone ? (
                <span>Undone</span>
              ) : (
                <Button variant="link" size="inline" className="text-accent-600" onClick={() => onUndo(item.id)}>
                  Undo
                </Button>
              ))}
          </li>
        ))}
      </ul>
    </details>
  );
}
