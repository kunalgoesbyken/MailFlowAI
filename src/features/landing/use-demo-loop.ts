import { useEffect, type RefObject } from 'react';
import { boxOf, type DemoSpec } from './demos';
import { REDUCED_MOTION_QUERY } from './reduced-motion';
import { toKeyframes } from './timeline';

const VIEW_MARGIN = '100px';
const MS_PER_SECOND = 1000;
const LAYER_ATTRIBUTE = 'data-layer';

type Player = { element: HTMLElement; animation: Animation };

const createPlayers = (stage: HTMLElement, spec: DemoSpec): Player[] =>
  spec.layers.flatMap((layer, index) => {
    if (layer.beats.length === 0) return [];
    const element = stage.querySelector<HTMLElement>(`[${LAYER_ATTRIBUTE}="${index}"]`);
    if (!element) return [];
    const animation = element.animate(toKeyframes(spec.duration, layer.beats, boxOf(spec, layer)), {
      duration: spec.duration * MS_PER_SECOND,
      iterations: Infinity,
      fill: 'both',
    });
    animation.pause();
    return [{ element, animation }];
  });

export function useDemoLoop(stageRef: RefObject<HTMLElement | null>, spec: DemoSpec): void {
  useEffect(() => {
    const stage = stageRef.current;
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY);
    if (!stage || reduced.matches) return;

    const players = createPlayers(stage, spec);
    let inView = false;

    const sync = (): void => {
      const running = inView && document.visibilityState === 'visible';
      for (const { element, animation } of players) {
        element.style.willChange = running ? 'opacity, transform' : '';
        if (running) animation.play();
        else animation.pause();
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        const entered = entry.isIntersecting && !inView;
        inView = entry.isIntersecting;
        if (entered) for (const { animation } of players) animation.currentTime = 0;
        sync();
      },
      { rootMargin: VIEW_MARGIN },
    );
    const settle = (): void => {
      if (!reduced.matches) return;
      for (const { animation } of players) animation.cancel();
    };

    observer.observe(stage);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', settle);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', settle);
      for (const { element, animation } of players) {
        animation.cancel();
        element.style.willChange = '';
      }
    };
  }, [stageRef, spec]);
}
