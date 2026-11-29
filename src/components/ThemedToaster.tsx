'use client';

import { useEffect } from 'react';
import { Toaster, type ToastClassnames } from 'sonner';
import { activeHtmlElement, isFocusIdle } from '@/lib/focus';

const FAB_CLEARANCE = 'var(--spacing-fab-clearance)';
const TOASTER_SELECTOR = '[data-sonner-toaster]';
const TOAST_SELECTOR = '[data-sonner-toast]';
const FOCUS_EVENTS = ['focusin', 'focusout'] as const;
const FOCUS_COVER_ATTRIBUTE = 'data-covers-focus';

const TOAST_CLASSES: ToastClassnames = {
  toast: 'flex w-full items-center gap-4 rounded bg-inverse-surface px-4 py-3 text-sm text-inverse-ink',
  content: 'flex-1',
  icon: 'hidden',
  actionButton:
    'ml-auto min-h-8 shrink-0 rounded px-2 text-sm font-medium text-inverse-action hover:bg-inverse-ink/10 pointer-coarse:min-h-11',
};

const overlaps = (a: DOMRect, b: DOMRect): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const hideToastsCoveringFocus = (): void => {
  const focused = isFocusIdle() ? null : activeHtmlElement();
  for (const shown of document.querySelectorAll(TOAST_SELECTOR)) {
    const isCovering = !!focused && !shown.contains(focused) && overlaps(shown.getBoundingClientRect(), focused.getBoundingClientRect());
    shown.toggleAttribute(FOCUS_COVER_ATTRIBUTE, isCovering);
  }
};

const keepFocusInsideToaster = (event: Event): void => {
  if (event.target instanceof Element && event.target.closest(TOASTER_SELECTOR)) event.stopPropagation();
};

export function ThemedToaster() {
  useEffect(() => {
    for (const type of FOCUS_EVENTS) {
      document.body.addEventListener(type, keepFocusInsideToaster);
      document.addEventListener(type, hideToastsCoveringFocus);
    }
    return () => {
      for (const type of FOCUS_EVENTS) {
        document.body.removeEventListener(type, keepFocusInsideToaster);
        document.removeEventListener(type, hideToastsCoveringFocus);
      }
    };
  }, []);

  return <Toaster position="bottom-left" mobileOffset={{ bottom: FAB_CLEARANCE }} toastOptions={{ unstyled: true, classNames: TOAST_CLASSES }} />;
}
