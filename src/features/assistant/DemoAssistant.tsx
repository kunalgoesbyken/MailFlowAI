import { useMemo } from 'react';
import { getToolName, isToolUIPart, type UIMessage } from 'ai';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { ChatError } from './ChatError';
import { ChatLayout, MessageBubble } from './ChatLayout';
import { ListedEmails } from './email-list/ListedEmails';
import { SHOW_EMAILS_TOOL, showEmailsOutputSchema, type ListedEmail } from './email-list/listed-email';
import { useAIChat } from './useAIChat';

type MessagePart = UIMessage['parts'][number];

type Block = { key: string; text: string; emails: ListedEmail[] };

const listedEmailsOf = (part: MessagePart): ListedEmail[] => {
  if (!isToolUIPart(part) || getToolName(part) !== SHOW_EMAILS_TOOL || part.state !== 'output-available') return [];
  const parsed = showEmailsOutputSchema.safeParse(part.output);
  return parsed.success ? parsed.data.emails : [];
};

const toBlocks = (message: UIMessage): Block[] =>
  message.parts.flatMap((part, index) => {
    const text = part.type === 'text' ? part.text.trim() : '';
    const emails = listedEmailsOf(part);
    return text || emails.length > 0 ? [{ key: `${message.id}-${index}`, text, emails }] : [];
  });

export function DemoAssistant() {
  const { messages, sendMessage, setMessages, stop, status, error } = useAIChat();
  const aiGate = useCreditGate();

  const scrollKey = useMemo(() => [messages, status], [messages, status]);
  const isBusy = status === 'submitted' || status === 'streaming';
  const visible = messages.map((message) => ({ message, blocks: toBlocks(message) })).filter(({ blocks }) => blocks.length > 0);
  const lastMessage = messages[messages.length - 1];
  const isWorking = isBusy && (!lastMessage || lastMessage.role === 'user' || toBlocks(lastMessage).length === 0);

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
      {visible.map(({ message, blocks }) =>
        message.role === 'user' ? (
          blocks.map((block) => <MessageBubble key={block.key} role="user" text={block.text} />)
        ) : (
          <div key={message.id} className="space-y-2">
            {blocks.map((block) => (
              <div key={block.key} className="space-y-2">
                {block.text && <MessageBubble role="assistant" text={block.text} />}
                {block.emails.length > 0 && <ListedEmails emails={block.emails} />}
              </div>
            ))}
          </div>
        )
      )}
    </ChatLayout>
  );
}
