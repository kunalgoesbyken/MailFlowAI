import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { markAsRead } from './actions';

export const selectEmail = async (email: Email): Promise<void> => {
  useAppStore.getState().setSelectedEmailId(email.id);
  if (email.isUnread) await markAsRead(email.id, true, { announce: false });
};
