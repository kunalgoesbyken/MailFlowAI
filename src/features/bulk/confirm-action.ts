import { create } from 'zustand';
import type { Email } from '@/types/email';
import type { BulkAction } from './actions';

type Pending = { action: BulkAction; emails: Email[] };

type ConfirmActionState = {
  pending: Pending | null;
  ask: (action: BulkAction, emails: Email[]) => void;
  clear: () => void;
};

export const useConfirmAction = create<ConfirmActionState>((set) => ({
  pending: null,
  ask: (action, emails) => set({ pending: { action, emails } }),
  clear: () => set({ pending: null }),
}));
