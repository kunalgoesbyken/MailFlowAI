import { streamText } from 'ai';
import { aiRoute } from '@/lib/ai-route';
import { createChatAgent, createReader } from '@/features/assistant/chat-agent';
import { parseChatRequest } from '@/features/assistant/chat-request';
import { toStreamError } from '@/features/assistant/chat-errors';
import { CHAT_BUDGETS } from '@/features/assistant/limits';

export const POST = aiRoute(async ({ caller, body, model }) => {
  const budget = CHAT_BUDGETS[caller.kind];
  const { messages, context } = await parseChatRequest(body, budget.messages);
  const agent = createChatAgent({ context, reader: createReader(caller), maxSteps: budget.steps });
  const result = streamText({ model, messages, ...agent });
  return result.toUIMessageStreamResponse({ onError: toStreamError });
});
