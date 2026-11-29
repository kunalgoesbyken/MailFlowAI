'use client';

import { Toaster, type ToastClassnames } from 'sonner';

const FAB_CLEARANCE_PX = 88;

const TOAST_CLASSES: ToastClassnames = {
  toast: 'flex w-full items-center gap-4 rounded bg-inverse-surface px-4 py-3 text-sm text-inverse-ink',
  content: 'flex-1',
  icon: 'hidden',
  actionButton:
    'ml-auto min-h-8 shrink-0 rounded px-2 text-sm font-medium text-inverse-action hover:bg-inverse-ink/10 pointer-coarse:min-h-11',
};

export function ThemedToaster() {
  return <Toaster position="bottom-left" mobileOffset={{ bottom: FAB_CLEARANCE_PX }} toastOptions={{ unstyled: true, classNames: TOAST_CLASSES }} />;
}
