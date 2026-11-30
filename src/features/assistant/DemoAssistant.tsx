import { useMemo } from 'react';
import type { UIMessage } from 'ai';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { ChatError } from './ChatError';
import { ChatLayout, MessageBubble } from './ChatLayout';
import { useAIChat } from './useAIChat';

const getText = (msg: UIMessage): string =>
  msg.parts
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('\n\n')
    .trim();

export function DemoAssistant() {
  const { messages, sendMessage, setMessages, stop, status, error } = useAIChat();
  const aiGate = useCreditGate();

  const scrollKey = useMemo(() => [messages, status], [messages, status]);
  const isBusy = status === 'submitted' || status === 'streaming';
  const visibleMessages = messages.filter((msg) => getText(msg));
  const lastMessage = messages[messages.length - 1];
  const isWorking = isBusy && (!lastMessage || lastMessage.role === 'user' || !getText(lastMessage));

  return (
    <ChatLayout
      scrollKey={scrollKey}
      isEmpty={messages.length === 0}
      isBusy={isBusy}
      isWorking={isWorking}
      disabled={aiGate.disabled}
      title={aiGate.title}
      error={error && !aiGate.disabled ? <ChatError error={error} /> : null}
      canClear={messages.length > 0}
      onSend={sendMessage}
      onStop={stop}
      onClear={() => setMessages([])}
    >
      {visibleMessages.map((msg) => (
        <MessageBubble key={msg.id} role={msg.role === 'user' ? 'user' : 'assistant'} text={getText(msg)} />
      ))}
    </ChatLayout>
  );
}
