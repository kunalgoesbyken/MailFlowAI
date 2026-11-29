import { type CSSProperties, useState, useCallback, useEffect, type KeyboardEvent, type PointerEvent } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useIsSignedIn } from '@/features/auth/useIsSignedIn';
import { AssistantChat } from './AssistantChat';
import { AiCreditsMeter } from './AiCreditsMeter';

type CopilotSidebarProps = {
  isOpen: boolean;
  onClose: () => void;
  width: number;
  onWidthChange: (width: number) => void;
};

const MIN_WIDTH = 280;
const MAX_WIDTH = 500;
const KEYBOARD_STEP = 20;

const clampWidth = (width: number): number => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));

const KEY_DELTAS: Record<string, number> = { ArrowLeft: KEYBOARD_STEP, ArrowRight: -KEYBOARD_STEP };

export function CopilotSidebar({ isOpen, onClose, width, onWidthChange }: CopilotSidebarProps) {
  const isSignedIn = useIsSignedIn();
  const [isResizing, setIsResizing] = useState(false);

  const startResize = useCallback((event: PointerEvent) => {
    event.preventDefault();
    setIsResizing(true);
  }, []);

  const resizeWithKeys = (event: KeyboardEvent) => {
    const delta = KEY_DELTAS[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    onWidthChange(clampWidth(width + delta));
  };

  useEffect(() => {
    if (!isResizing) return;

    const resize = (event: globalThis.PointerEvent) => onWidthChange(clampWidth(window.innerWidth - event.clientX));
    const stopResize = () => setIsResizing(false);

    document.addEventListener('pointermove', resize);
    document.addEventListener('pointerup', stopResize);
    document.body.style.userSelect = 'none';

    return () => {
      document.removeEventListener('pointermove', resize);
      document.removeEventListener('pointerup', stopResize);
      document.body.style.userSelect = '';
    };
  }, [isResizing, onWidthChange]);

  if (!isOpen) return null;

  return (
    <aside
      className="fixed inset-y-0 right-0 z-40 flex w-[var(--assistant-width)] max-w-full flex-col bg-surface lg:static lg:h-full lg:w-full lg:bg-transparent"
      style={{ '--assistant-width': `${width}px` } as CSSProperties}
      aria-label="Assistant"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize assistant"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={width}
        tabIndex={0}
        onPointerDown={startResize}
        onKeyDown={resizeWithKeys}
        className="absolute inset-y-0 left-0 hidden w-1 cursor-ew-resize hover:bg-accent-500 focus-visible:bg-accent-500 lg:block"
      />

      <div className="flex min-h-0 flex-1 flex-col bg-surface lg:rounded-2xl lg:border lg:border-neutral-200 lg:dark:border-neutral-800">
        <div className="flex shrink-0 items-center justify-between px-4 py-2">
          <div className="min-w-0">
            <h2 className="text-base font-normal">Assistant</h2>
            {isSignedIn && <AiCreditsMeter />}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close assistant">
            <X />
          </Button>
        </div>

        <div className="min-h-0 flex-1">
          {isSignedIn ? (
            <AssistantChat />
          ) : (
            <p className="p-6 text-center text-sm text-neutral-500">Sign in with Google to use the assistant.</p>
          )}
        </div>
      </div>
    </aside>
  );
}
