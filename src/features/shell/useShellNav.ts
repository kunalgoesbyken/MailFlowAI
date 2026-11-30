import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useViewportTier, type ViewportTier } from './viewport';

export type NavPlacement = 'inline' | 'overlay' | 'closed';

export type ShellNav = {
  tier: ViewportTier;
  placement: NavPlacement;
  isRail: boolean;
  navRef: RefObject<HTMLElement | null>;
  toggleMenu: () => void;
  closeOverlay: () => void;
};

export function useShellNav(): ShellNav {
  const tier = useViewportTier();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  const isDesktop = tier === 'desktop';
  const isOverlay = !isDesktop && isDrawerOpen;
  const placement: NavPlacement = isOverlay ? 'overlay' : tier === 'mobile' ? 'closed' : 'inline';
  const isRail = isDesktop ? isCollapsed : tier === 'tablet' && !isOverlay;

  const closeOverlay = useCallback(() => setIsDrawerOpen(false), []);
  const toggleMenu = useCallback(() => {
    if (isDesktop) setIsCollapsed((value) => !value);
    else setIsDrawerOpen((value) => !value);
  }, [isDesktop]);

  useEffect(() => {
    if (isDesktop) setIsDrawerOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    if (!isOverlay) return;
    const opener = document.activeElement;
    navRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setIsDrawerOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [isOverlay]);

  return { tier, placement, isRail, navRef, toggleMenu, closeOverlay };
}
