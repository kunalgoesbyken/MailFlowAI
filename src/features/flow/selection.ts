import { toast } from 'sonner';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { useFlowStore } from './flow-store';

export const findEmail = (emailId: string): Email | null => {
  const { emails, search, activeThread } = useAppStore.getState();
  return [...emails.inbox, ...emails.sent, ...search.results, ...(activeThread ?? [])].find((email) => email.id === emailId) ?? null;
};

export const getSelectedEmail = (): Email | null => {
  const { selectedEmailId } = useAppStore.getState();
  return selectedEmailId ? findEmail(selectedEmailId) : null;
};

export const canSnooze = (email: Email | null): boolean => !!email && email.labels.includes(SYSTEM_LABEL.inbox);

export const requestSnooze = (emailId: string): void => {
  if (!canSnooze(findEmail(emailId))) {
    toast.info('Only messages in your inbox can be snoozed');
    return;
  }
  useFlowStore.getState().openSnooze(emailId);
};
