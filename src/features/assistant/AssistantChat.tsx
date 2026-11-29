import { useState, useRef, useEffect, useCallback, memo } from 'react';
import { Send, Square, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { UIMessage } from 'ai';
import { cn } from '@/lib/utils';
import { useAiGate } from '@/lib/ai-credits-store';
import { useAIChat } from './useAIChat';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { Textarea } from '@/components/ui/textarea';
import { ChatError } from './ChatError';

const SUGGESTIONS = [
  'Show my unread emails',
  'Summarize the latest email',
  'Draft a reply to the open email',
  'Open the sent folder',
];

const getText = (msg: UIMessage): string =>
  msg.parts
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('\n\n')
    .trim();

export const AssistantChat = memo(function AssistantChat() {
  const { messages, sendMessage, setMessages, stop, status, error } = useAIChat();
  const aiGate = useAiGate();
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const isBusy = status === 'submitted' || status === 'streaming';

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, status]);

  const send = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isBusy || aiGate.disabled) return;
    setInput('');
    sendMessage(trimmed);
  }, [isBusy, aiGate.disabled, sendMessage]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  const visibleMessages = messages.filter((msg) => getText(msg));
  const lastMessage = messages[messages.length - 1];
  const isWorking = isBusy && (!lastMessage || lastMessage.role === 'user' || !getText(lastMessage));

  return (
    <div className="flex h-full flex-col">
      <div role="log" aria-live="polite" aria-label="Assistant conversation" className="flex-1 space-y-4 overflow-y-auto px-4 py-2">
        {messages.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-ink-muted">Ask me to find, open, draft or reply to email.</p>
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => send(suggestion)}
                disabled={aiGate.disabled}
                title={aiGate.title}
                className="block w-full rounded-lg border border-line px-3 py-2 text-left text-sm hover:bg-hover disabled:opacity-50 disabled:hover:bg-transparent"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {visibleMessages.map((msg) => (
          <div key={msg.id} className={cn('flex', msg.role === 'user' && 'justify-end')}>
            <div
              dir="auto"
              className={cn(
                'break-words text-sm',
                msg.role === 'user'
                  ? 'max-w-[90%] whitespace-pre-wrap rounded-2xl bg-chip px-3 py-2 text-ink'
                  : 'w-full [&_a]:text-accent-600 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5'
              )}
            >
              {msg.role === 'user' ? (
                getText(msg)
              ) : (
                <ReactMarkdown disallowedElements={['img']}>{getText(msg)}</ReactMarkdown>
              )}
            </div>
          </div>
        ))}

        {isWorking && <p className="text-xs text-ink-muted">Thinking...</p>}
        {error && !aiGate.disabled && <ChatError error={error} />}
        <div ref={endRef} />
      </div>

      <div className="p-3">
        {aiGate.title && (
          <Notice variant="info" className="mb-2 rounded-lg px-3 py-1 text-xs">
            {aiGate.title}
          </Notice>
        )}
        <div className="flex items-end gap-1 rounded-2xl border border-outline bg-surface py-1 pl-3 pr-1">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask the assistant"
            aria-label="Message the assistant"
            disabled={aiGate.disabled}
            dir="auto"
            rows={2}
            className="min-h-0 resize-none border-0 bg-transparent px-0 pointer-coarse:text-base"
          />
          {isBusy ? (
            <IconButton icon={Square} label="Stop" onClick={stop} />
          ) : (
            <IconButton icon={Send} label="Send" title={aiGate.title} onClick={() => send(input)} disabled={!input.trim() || aiGate.disabled} />
          )}
        </div>
        {messages.length > 0 && (
          <Button variant="link" size="inline" onClick={() => setMessages([])} className="mt-2 gap-1 text-xs text-ink-muted no-underline [&_svg]:size-3">
            <Trash2 aria-hidden />
            Clear chat
          </Button>
        )}
      </div>
    </div>
  );
});
