'use client';

import { useRef, type ReactNode } from 'react';
import { FlipPanel } from './FlipPanel';
import { useFooterReveal } from './use-footer-reveal';

export function FooterReveal({ children }: { children: ReactNode }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useFooterReveal(contentRef, panelRef);
  return (
    <>
      <FlipPanel ref={panelRef} />
      <div className="lift" ref={contentRef}>
        {children}
      </div>
    </>
  );
}
