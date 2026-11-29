import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { runAppTools } from './app-tools';
import { chatFetch } from './chat-errors';
import { useAssistantContext } from './useAssistantContext';

export function useAIChat() {
  const context = useAssistantContext();

  const chat = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat', fetch: chatFetch }),
    onFinish: ({ message }) => runAppTools(message),
  });

  const sendMessage = (text: string) => chat.sendMessage({ text }, { body: { context } });

  return { ...chat, sendMessage };
}
