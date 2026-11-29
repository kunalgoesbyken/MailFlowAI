import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';

const OVERSCAN_ROWS = 40;
const ESTIMATED_ROW_HEIGHT_PX = 40;

export type RowWindow = {
  start: number;
  end: number;
  rowHeight: number;
  measureRow: (row: HTMLElement | null) => void;
};

export function useRowWindow(scrollerRef: RefObject<HTMLElement | null>, count: number): RowWindow {
  const [rowHeight, setRowHeight] = useState(ESTIMATED_ROW_HEIGHT_PX);
  const [firstVisible, setFirstVisible] = useState(0);
  const [visibleCount, setVisibleCount] = useState(0);
  const rowObserver = useRef<ResizeObserver | null>(null);

  const measureRow = useCallback((row: HTMLElement | null) => {
    rowObserver.current?.disconnect();
    rowObserver.current = null;
    if (!row) return;
    const observer = new ResizeObserver(() => {
      const { height } = row.getBoundingClientRect();
      if (height > 0) setRowHeight(height);
    });
    observer.observe(row);
    rowObserver.current = observer;
  }, []);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const sync = (): void => {
      setFirstVisible(Math.floor(scroller.scrollTop / rowHeight));
      setVisibleCount(Math.ceil(scroller.clientHeight / rowHeight));
    };

    sync();
    scroller.addEventListener('scroll', sync, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener('scroll', sync);
      observer.disconnect();
    };
  }, [scrollerRef, rowHeight]);

  const start = Math.min(Math.max(0, firstVisible - OVERSCAN_ROWS), count);
  const end = Math.min(count, firstVisible + visibleCount + OVERSCAN_ROWS);

  return { start, end, rowHeight, measureRow };
}
