import { useEffect, useRef } from 'react';

const LAYER_KEY = 'mailflowLayer';

export type BackLayer = { isOpen: boolean; close: () => void };

const layerOf = (state: unknown): number => {
  const value = typeof state === 'object' && state !== null ? (state as Record<string, unknown>)[LAYER_KEY] : undefined;
  return typeof value === 'number' ? value : 0;
};

const doNothing = (): void => undefined;

export function useBackDismiss(layers: BackLayer[], isEnabled: boolean): void {
  const openLayers = isEnabled ? layers.filter((layer) => layer.isOpen) : [];
  const depth = openLayers.length;
  const pushed = useRef(0);
  const closeTop = useRef(doNothing);
  closeTop.current = openLayers[openLayers.length - 1]?.close ?? doNothing;

  useEffect(() => {
    const onPopState = (event: PopStateEvent): void => {
      const target = layerOf(event.state);
      if (target >= pushed.current) return;
      pushed.current = target;
      closeTop.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const extra = pushed.current - depth;
    if (extra > 0) {
      pushed.current = depth;
      window.history.go(-extra);
      return;
    }
    for (let layer = pushed.current + 1; layer <= depth; layer += 1) {
      window.history.pushState({ [LAYER_KEY]: layer }, '');
    }
    pushed.current = depth;
  }, [depth]);
}
