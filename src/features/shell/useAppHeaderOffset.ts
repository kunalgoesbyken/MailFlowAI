import { useLayoutEffect, type RefObject } from 'react';

const APP_HEADER_PROPERTY = '--spacing-app-header';

export function useAppHeaderOffset(shellRef: RefObject<HTMLElement | null>, headerRef: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const shell = shellRef.current;
    const header = headerRef.current;
    if (!shell || !header) return;

    const publish = (): void => shell.style.setProperty(APP_HEADER_PROPERTY, `${header.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(header);

    return () => {
      observer.disconnect();
      shell.style.removeProperty(APP_HEADER_PROPERTY);
    };
  }, [shellRef, headerRef]);
}
