import { useEffect, type RefObject } from 'react';
import { FLIP_FRAMES } from './FlipPanel';
import { REDUCED_MOTION_QUERY } from './reduced-motion';

const MAX_LIFT_PX = 260;
const LIFT_DECAY_PX = 500;
const RELEASE_MS = 140;
const SETTLE_MS = 90;
const FRAME_MS = 150;
const MAX_FRAME_DT_MS = 50;
const REST_EPSILON_PX = 0.5;
const BOTTOM_TOLERANCE_PX = 1;

const atBottom = (): boolean => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - BOTTOM_TOLERANCE_PX;

export function useFooterReveal(contentRef: RefObject<HTMLElement | null>, panelRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const content = contentRef.current;
    const panel = panelRef.current;
    if (!content || !panel || window.matchMedia(REDUCED_MOTION_QUERY).matches) return;

    let offset = 0;
    let target = 0;
    let lift = 0;
    let releaseAt = 0;
    let frame = -1;
    let last = 0;
    let raf = 0;
    let touchY = 0;

    const rest = (): void => {
      lift = 0;
      content.style.transform = '';
      panel.dataset.active = 'false';
      raf = 0;
    };

    const tick = (now: number): void => {
      const dt = Math.min(now - last, MAX_FRAME_DT_MS);
      last = now;
      if (releaseAt && now >= releaseAt) {
        offset = 0;
        target = 0;
        releaseAt = 0;
      }
      lift += (target - lift) * (1 - Math.exp(-dt / SETTLE_MS));
      if (offset === 0 && Math.abs(lift) < REST_EPSILON_PX) {
        rest();
        return;
      }
      content.style.transform = `translate3d(0, ${lift}px, 0)`;
      panel.dataset.active = 'true';
      const next = Math.floor(now / FRAME_MS) % FLIP_FRAMES;
      if (next !== frame) {
        frame = next;
        panel.dataset.frame = String(next);
      }
      raf = requestAnimationFrame(tick);
    };

    const push = (delta: number): void => {
      if (offset === 0 && !(delta > 0 && atBottom())) return;
      offset = Math.max(0, offset + delta);
      target = -MAX_LIFT_PX * (1 - Math.exp(-offset / LIFT_DECAY_PX));
      releaseAt = performance.now() + RELEASE_MS;
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const onWheel = (event: WheelEvent): void => push(event.deltaY);
    const onTouchStart = (event: TouchEvent): void => {
      touchY = event.touches[0].clientY;
    };
    const onTouchMove = (event: TouchEvent): void => {
      const y = event.touches[0].clientY;
      push(touchY - y);
      touchY = y;
    };
    const onTouchEnd = (): void => {
      if (offset > 0) releaseAt = performance.now();
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      cancelAnimationFrame(raf);
      rest();
    };
  }, [contentRef, panelRef]);
}
