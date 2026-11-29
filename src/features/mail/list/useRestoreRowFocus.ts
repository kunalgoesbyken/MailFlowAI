import { useLayoutEffect } from 'react';
import type { Email } from '@/types/email';
import { focusRowOpener, takeOpenedRowId } from '../row-focus';

export function useRestoreRowFocus(emails: Email[], scrollToIndex: (index: number) => void): void {
  useLayoutEffect(() => {
    const emailId = takeOpenedRowId();
    if (emailId === null) return;
    const index = emails.findIndex((email) => email.id === emailId);
    if (index === -1) return;
    scrollToIndex(index);
    requestAnimationFrame(() => focusRowOpener(emailId));
  }, []);
}
