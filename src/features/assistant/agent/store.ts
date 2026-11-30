import { create } from 'zustand';
import type { Revert } from '@/features/bulk/ops';
import { AGENT_LIMITS } from './limits';
import { NOTE_TEXT } from './copy';
import type { TranscriptEntry } from './prompt';
import type { Proposal } from './proposals';

export type ProposalStatus = 'pending' | 'applying' | 'approved' | 'cancelled' | 'failed';

export type ChatEntry =
  | { id: string; kind: 'user' | 'assistant'; text: string }
  | { id: string; kind: 'proposal'; proposal: Proposal; status: ProposalStatus };

export type ActivityItem = { id: string; text: string; revert: Revert | null; undone: boolean };

type AgentSession = {
  entries: ChatEntry[];
  activity: ActivityItem[];
  busy: boolean;
  error: string | null;
  addMessage: (kind: 'user' | 'assistant', text: string) => void;
  addProposal: (proposal: Proposal) => void;
  setStatus: (proposalId: string, status: ProposalStatus) => void;
  addActivity: (text: string, revert?: Revert) => void;
  markUndone: (activityId: string) => void;
  setBusy: (busy: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
};

const newId = (): string => crypto.randomUUID();

const EMPTY = { entries: [], activity: [], busy: false, error: null } satisfies Pick<AgentSession, 'entries' | 'activity' | 'busy' | 'error'>;

export const useAgentSession = create<AgentSession>()((set) => ({
  ...EMPTY,
  addMessage: (kind, text) => set((state) => ({ entries: [...state.entries, { id: newId(), kind, text }] })),
  addProposal: (proposal) =>
    set((state) => ({ entries: [...state.entries, { id: proposal.id, kind: 'proposal', proposal, status: 'pending' }] })),
  setStatus: (proposalId, status) =>
    set((state) => ({
      entries: state.entries.map((entry) => (entry.kind === 'proposal' && entry.id === proposalId ? { ...entry, status } : entry)),
    })),
  addActivity: (text, revert) =>
    set((state) => ({
      activity: [{ id: newId(), text, revert: revert ?? null, undone: false }, ...state.activity].slice(0, AGENT_LIMITS.activityEntries),
    })),
  markUndone: (activityId) =>
    set((state) => ({ activity: state.activity.map((item) => (item.id === activityId ? { ...item, undone: true } : item)) })),
  setBusy: (busy) => set({ busy }),
  setError: (error) => set({ error }),
  reset: () => set(EMPTY),
}));

export const toTranscript = (entries: ChatEntry[]): TranscriptEntry[] =>
  entries.map((entry) =>
    entry.kind === 'proposal'
      ? { role: 'assistant', text: NOTE_TEXT[entry.status] }
      : { role: entry.kind, text: entry.text }
  );
