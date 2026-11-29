import { useEffect, useState, type RefObject } from 'react';

const SCROLLED_THRESHOLD_PX = 24;

export function useIsScrolled(containerRef: RefObject<HTMLElement | null>): boolean {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const track = (event: Event): void => {
      if (event.target instanceof HTMLElement) setIsScrolled(event.target.scrollTop > SCROLLED_THRESHOLD_PX);
    };
    container.addEventListener('scroll', track, true);
    return () => container.removeEventListener('scroll', track, true);
  }, [containerRef]);

  return isScrolled;
}
