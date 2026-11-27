import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFlowStore } from '../flow-store';
import { getShortcutGroups } from '../shortcuts';

export function ShortcutsHelp() {
  const isOpen = useFlowStore((state) => state.overlay === 'help');
  const closeOverlay = useFlowStore((state) => state.closeOverlay);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeOverlay()}>
      <DialogContent className="max-h-[80vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Single-key shortcuts are paused while you type in a field.</DialogDescription>
        </DialogHeader>

        {isOpen &&
          getShortcutGroups().map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-neutral-500">{group.title}</h3>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
                {group.items.map((item) => (
                  <div key={item.label} className="contents">
                    <dt>{item.label}</dt>
                    <dd className="flex gap-1">
                      {item.keys.map((key) => (
                        <kbd key={key} className="rounded border border-neutral-200 px-1.5 text-xs dark:border-neutral-700">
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
