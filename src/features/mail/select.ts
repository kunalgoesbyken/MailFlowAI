import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { markAsRead } from './actions';
import { openDraftInCompose } from './compose/drafts';
import { kindOf } from './email-state';

export const selectEmail = async (email: Email): Promise<void> => {
  if (kindOf(email) === 'draft') return openDraftInCompose(email);
  useAppStore.getState().setSelectedEmailId(email.id);
  if (email.isUnread) await markAsRead(email.id, true, { announce: false });
};
