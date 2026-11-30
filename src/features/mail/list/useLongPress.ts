import { useRef, type TouchEvent } from 'react';

const LONG_PRESS_MS = 500;
const MOVE_SLOP_PX = 10;

type TouchHandlers = {
  onTouchStart: (event: TouchEvent) => void;
  onTouchMove: (event: TouchEvent) => void;
  onTouchEnd: () => void;
  onTouchCancel: () => void;
};

export function useLongPress(onLongPress: () => void): { handlers: TouchHandlers; consumeLongPress: () => boolean } {
  const timer = useRef<number | undefined>(undefined);
  const origin = useRef({ x: 0, y: 0 });
  const fired = useRef(false);

  const cancel = (): void => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };

  const handlers: TouchHandlers = {
    onTouchStart: (event) => {
      const { clientX, clientY } = event.touches[0];
      origin.current = { x: clientX, y: clientY };
      fired.current = false;
      timer.current = window.setTimeout(() => {
        fired.current = true;
        onLongPress();
      }, LONG_PRESS_MS);
    },
    onTouchMove: (event) => {
      const { clientX, clientY } = event.touches[0];
      if (Math.hypot(clientX - origin.current.x, clientY - origin.current.y) > MOVE_SLOP_PX) cancel();
    },
    onTouchEnd: cancel,
    onTouchCancel: cancel,
  };

  const consumeLongPress = (): boolean => {
    const wasLongPress = fired.current;
    fired.current = false;
    return wasLongPress;
  };

  return { handlers, consumeLongPress };
}
