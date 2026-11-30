import { streamText } from 'ai';
import { aiRoute } from '@/lib/ai-route';
import { createChatAgent, createDemoReader } from '@/features/assistant/chat-agent';
import { parseChatRequest } from '@/features/assistant/chat-request';
import { toStreamError } from '@/features/assistant/stream-error';
import { DEMO_CHAT_BUDGET } from '@/features/assistant/limits';

export const POST = aiRoute(async ({ body, model, refundCredit }) => {
  const { messages, context } = await parseChatRequest(body, DEMO_CHAT_BUDGET.messages);
  const agent = createChatAgent({ context, reader: createDemoReader(), maxSteps: DEMO_CHAT_BUDGET.steps });
  const result = streamText({ model, messages, ...agent });
  return result.toUIMessageStreamResponse({
    onError: (error) => {
      refundCredit();
      return toStreamError(error);
    },
  });
});
