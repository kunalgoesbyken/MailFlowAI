import { localIsoDate } from '@/lib/local-date';
import { runLocalVariants } from '@/features/local-ai/run';
import type { ChatContextData } from '../chat-request';
import { AGENT_SYSTEM_PROMPT, renderAgentPrompts, type TranscriptEntry } from './prompt';
import { agentStepSchema, type AgentStep } from './protocol';

export const createDecider =
  (context: ChatContextData | null) =>
  (entries: TranscriptEntry[], signal?: AbortSignal): Promise<AgentStep> =>
    runLocalVariants({
      system: AGENT_SYSTEM_PROMPT,
      schema: agentStepSchema,
      variants: renderAgentPrompts(entries, context, localIsoDate()),
      signal,
    });
