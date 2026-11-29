import { useRef, useState, type PointerEvent } from 'react';

const COMMIT_RATIO = 0.4;
const LOCK_SLOP_PX = 12;
const TOUCH_POINTER = 'touch';

type GestureMode = 'pending' | 'swipe' | 'scroll';

type Gesture = { pointerId: number; x: number; y: number; width: number; offset: number; mode: GestureMode };

type SwipeState = { offset: number; width: number; isDragging: boolean };

type SwipeHandlers = {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
};

export type RowSwipe = SwipeState & { isArmed: boolean; handlers: SwipeHandlers };

const AT_REST: SwipeState = { offset: 0, width: 0, isDragging: false };

const isPastThreshold = (offset: number, width: number): boolean => Math.abs(offset) >= width * COMMIT_RATIO;

const clampTo = (offset: number, width: number): number => Math.max(-width, Math.min(width, offset));

export function useRowSwipe(onCommit: (() => unknown) | null): RowSwipe {
  const [state, setState] = useState<SwipeState>(AT_REST);
  const gesture = useRef<Gesture | null>(null);

  const reset = (): void => setState(AT_REST);

  const onPointerDown = (event: PointerEvent<HTMLElement>): void => {
    if (!onCommit || event.pointerType !== TOUCH_POINTER || !event.isPrimary) return;
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    gesture.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      width: event.currentTarget.offsetWidth,
      offset: 0,
      mode: 'pending',
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>): void => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId || current.mode === 'scroll') return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;

    if (current.mode === 'pending') {
      if (Math.hypot(dx, dy) < LOCK_SLOP_PX) return;
      current.mode = Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'scroll';
      if (current.mode === 'scroll') return;
      current.x = event.clientX;
      current.offset = 0;
      setState({ offset: 0, width: current.width, isDragging: true });
      return;
    }

    current.offset = clampTo(dx, current.width);
    setState({ offset: current.offset, width: current.width, isDragging: true });
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>): void => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    gesture.current = null;
    if (current.mode !== 'swipe') return;
    if (!onCommit || !isPastThreshold(current.offset, current.width)) {
      reset();
      return;
    }
    setState({ offset: Math.sign(current.offset) * current.width, width: current.width, isDragging: false });
    void Promise.resolve(onCommit()).finally(reset);
  };

  const onPointerCancel = (event: PointerEvent<HTMLElement>): void => {
    if (gesture.current?.pointerId !== event.pointerId) return;
    gesture.current = null;
    reset();
  };

  return {
    ...state,
    isArmed: state.offset !== 0 && isPastThreshold(state.offset, state.width),
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
