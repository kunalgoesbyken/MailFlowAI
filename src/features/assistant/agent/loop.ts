import { cleanMultiline } from '@/features/voice/text';
import { isLocalAiError, LOCAL_AI_ERROR } from '@/features/local-ai/errors';
import { AGENT_COPY, ACTIVITY_TEXT } from './copy';
import { AGENT_LIMITS } from './limits';
import { REPLY_TOOL, isChangeTool, type AgentStep, type ChangeTool, type ReadTool } from './protocol';
import type { TranscriptEntry } from './prompt';
import type { Proposal } from './proposals';
import type { ProposeResult, ToolResult } from './tools';

export type AgentDeps = {
  decide: (entries: TranscriptEntry[], signal?: AbortSignal) => Promise<AgentStep>;
  read: (tool: ReadTool, args: Record<string, unknown> | undefined) => Promise<ToolResult>;
  propose: (tool: ChangeTool, args: Record<string, unknown> | undefined) => Promise<ProposeResult>;
  onProposal: (proposal: Proposal) => void;
  onActivity: (text: string) => void;
};

type TurnOptions = { transcript: TranscriptEntry[]; deps: AgentDeps; signal?: AbortSignal };

export type TurnResult = { reply: string; proposals: Proposal[] };

const TOO_MANY_PROPOSALS = 'Too many proposals in one request';
const QUEUED_NOTE = 'Proposal shown to the user. It has not been applied and waits for their approval.';
const REPLY_CHARS = 4000;

const finish = (reply: string | undefined, proposals: Proposal[]): TurnResult => ({
  reply: cleanMultiline(reply ?? '', REPLY_CHARS) || AGENT_COPY.emptyReply,
  proposals,
});

export const runAgentTurn = async ({ transcript, deps, signal }: TurnOptions): Promise<TurnResult> => {
  const entries = [...transcript];
  const proposals: Proposal[] = [];

  for (let step = 0; step < AGENT_LIMITS.maxSteps; step += 1) {
    signal?.throwIfAborted();
    let decision: AgentStep;
    try {
      decision = await deps.decide(entries, signal);
    } catch (error) {
      if (isLocalAiError(error, LOCAL_AI_ERROR.badOutput)) continue;
      throw error;
    }

    if (decision.tool === REPLY_TOOL) return finish(decision.reply, proposals);

    const tool = decision.tool;
    const args = decision.args;
    entries.push({ role: 'call', tool, args: args ?? {} });

    if (isChangeTool(tool)) {
      if (proposals.length >= AGENT_LIMITS.maxProposalsPerTurn) {
        entries.push({ role: 'result', tool, ok: false, data: TOO_MANY_PROPOSALS });
        continue;
      }
      const result = await deps.propose(tool, args);
      if (!result.ok) {
        entries.push({ role: 'result', tool, ok: false, data: result.error });
        continue;
      }
      proposals.push(result.proposal);
      deps.onProposal(result.proposal);
      entries.push({ role: 'result', tool, ok: true, data: QUEUED_NOTE });
      continue;
    }

    const result = await deps.read(tool, args);
    if (result.ok) deps.onActivity(ACTIVITY_TEXT[tool]);
    entries.push({ role: 'result', tool, ok: result.ok, data: result.ok ? result.data : result.error });
  }

  return { reply: proposals.length > 0 ? AGENT_COPY.proposalsWaiting : AGENT_COPY.stepCap, proposals };
};
