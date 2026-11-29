import { useEffect } from 'react';
import type { Email } from '@/types/email';
import { useMultiSelect } from './multi-select';

export const useSelectionOrder = (emails: Email[]): void => {
  useEffect(() => {
    useMultiSelect.getState().setOrder(emails.map((email) => email.id));
  }, [emails]);
};
