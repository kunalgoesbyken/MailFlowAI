import { convertToModelMessages, streamText, type ModelMessage, type UIMessage } from 'ai';
import { aiRoute } from '@/lib/ai-route';
import { CHAT_LIMITS, DEMO_LIMITS, HttpError, buildChatContext, validateMessages } from '@/lib/chat-guard';
import { createChatAgent, createDemoReader } from '@/features/assistant/chat-agent';
import { createMailboxReader } from '@/features/assistant/gmail-read';
import { toStreamError } from '@/features/assistant/chat-errors';

const toModelMessages = async (messages: UIMessage[]): Promise<ModelMessage[]> => {
  try {
    return await convertToModelMessages(messages);
  } catch {
    throw new HttpError(400, 'Invalid messages');
  }
};

export const POST = aiRoute(async ({ caller, body, model }) => {
  const demo = caller.kind === 'demo';
  const validated = validateMessages(body.messages);
  const messages = await toModelMessages(demo ? validated.slice(-DEMO_LIMITS.maxMessages) : validated);

  const agent = createChatAgent({
    context: buildChatContext(body.context),
    reader: demo ? createDemoReader() : createMailboxReader(caller.accessToken),
    maxSteps: demo ? DEMO_LIMITS.maxSteps : CHAT_LIMITS.maxSteps,
  });

  const result = streamText({ model, messages, ...agent });
  return result.toUIMessageStreamResponse({ onError: toStreamError });
});
