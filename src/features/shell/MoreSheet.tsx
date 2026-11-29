import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { MORE_VIEWS, formatBadge, type NavView } from './views';
import { useNavBadges } from './useNavBadges';

type MoreSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function MoreSheet({ open, onOpenChange }: MoreSheetProps) {
  const currentView = useAppStore((state) => state.currentView);
  const setCurrentView = useAppStore((state) => state.setCurrentView);
  const badges = useNavBadges();

  const choose = (view: NavView['id']) => {
    setCurrentView(view);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="top-auto bottom-0 left-0 max-w-none translate-x-0 translate-y-0 gap-2 rounded-t-xl p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:rounded-b-none sm:rounded-t-xl lg:hidden"
      >
        <DialogTitle className="px-2 pt-1 text-sm">More</DialogTitle>
        <nav aria-label="More views" className="flex flex-col">
          {MORE_VIEWS.map(({ id, label, icon: Icon }) => {
            const count = badges[id]?.count ?? 0;
            const isActive = currentView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => choose(id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex min-h-12 items-center gap-3 rounded-md px-2 text-left text-sm',
                  isActive ? 'bg-neutral-100 font-medium dark:bg-neutral-800' : 'hover:bg-neutral-100 dark:hover:bg-neutral-900'
                )}
              >
                <Icon aria-hidden className="h-5 w-5" />
                <span className="flex-1">{label}</span>
                {count > 0 && <span className="text-xs tabular-nums text-neutral-500">{formatBadge(count)}</span>}
              </button>
            );
          })}
        </nav>
      </DialogContent>
    </Dialog>
  );
}
