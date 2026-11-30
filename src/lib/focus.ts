import { useLayoutEffect } from 'react';

export const activeHtmlElement = (): HTMLElement | null => (document.activeElement instanceof HTMLElement ? document.activeElement : null);

export const isFocusIdle = (): boolean => activeHtmlElement() === document.body;

export function useReturnFocus(): void {
  useLayoutEffect(() => {
    const opener = activeHtmlElement();
    return () => opener?.focus();
  }, []);
}
