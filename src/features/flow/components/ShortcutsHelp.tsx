import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFlowStore, useOverlayOpen } from '../flow-store';
import { getShortcutGroups } from '../shortcuts';

export function ShortcutsHelp() {
  const isOpen = useOverlayOpen('help');
  const closeOverlay = useFlowStore((state) => state.closeOverlay);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeOverlay()}>
      <DialogContent className="max-h-dialog max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Single-key shortcuts are paused while you type in a field.</DialogDescription>
        </DialogHeader>

        {isOpen &&
          getShortcutGroups().map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h3 className="mb-1.5 text-sm font-medium">{group.title}</h3>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
                {group.items.map((item) => (
                  <div key={item.label} className="contents">
                    <dt>{item.label}</dt>
                    <dd className="flex gap-1">
                      {item.keys.map((key) => (
                        <kbd key={key} className="rounded border border-line bg-chip px-1.5 text-xs">
                          {key}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
      </DialogContent>
    </Dialog>
  );
}
