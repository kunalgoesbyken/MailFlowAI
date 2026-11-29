import { useCallback, useEffect, useState } from 'react';
import { isDesktopViewport } from './viewport';

const DEFAULT_WIDTH_PX = 340;

export type CopilotPanel = {
  isOpen: boolean;
  width: number;
  open: () => void;
  close: () => void;
  toggle: () => void;
  setWidth: (width: number) => void;
};

export function useCopilotPanel(): CopilotPanel {
  const [isOpen, setIsOpen] = useState(true);
  const [width, setWidth] = useState(DEFAULT_WIDTH_PX);

  useEffect(() => {
    if (!isDesktopViewport()) setIsOpen(false);
  }, []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((value) => !value), []);

  return { isOpen, width, open, close, toggle, setWidth };
}
