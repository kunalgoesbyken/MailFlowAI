import { useState, useRef, useEffect, useCallback, memo } from 'react';
import { Send, Square, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { UIMessage } from 'ai';
import { cn } from '@/lib/utils';
import { useAiGate } from '@/lib/ai-credits-store';
import { useAIChat } from './useAIChat';
import { Button } from '@/components/ui/button';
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
            <p className="text-sm text-neutral-600 dark:text-neutral-400">Ask me to find, open, draft or reply to email.</p>
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => send(suggestion)}
                disabled={aiGate.disabled}
                title={aiGate.title}
                className="block w-full rounded-lg border border-neutral-200 px-3 py-2 text-left text-sm hover:bg-neutral-100 disabled:opacity-50 disabled:hover:bg-transparent dark:border-neutral-800 dark:hover:bg-neutral-800"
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
                  ? 'max-w-[90%] whitespace-pre-wrap rounded-2xl bg-neutral-100 px-3 py-2 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'
                  : 'w-full [&_a]:text-accent-600 [&_a]:underline dark:[&_a]:text-accent-400 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5'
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

        {isWorking && <p className="text-xs text-neutral-600 dark:text-neutral-400">Thinking...</p>}
        {error && !aiGate.disabled && <ChatError error={error} />}
        <div ref={endRef} />
      </div>

      <div className="p-3">
        {aiGate.title && (
          <p role="status" className="mb-2 text-xs text-neutral-600 dark:text-neutral-400">
            {aiGate.title}
          </p>
        )}
        <div className="flex items-end gap-1 rounded-2xl border border-neutral-300 bg-surface py-1 pl-3 pr-1 dark:border-neutral-700">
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
            <Button size="icon" variant="ghost" onClick={stop} aria-label="Stop" title="Stop">
              <Square />
            </Button>
          ) : (
            <Button size="icon" variant="ghost" onClick={() => send(input)} disabled={!input.trim() || aiGate.disabled} aria-label="Send" title={aiGate.title ?? 'Send'}>
              <Send />
            </Button>
          )}
        </div>
        {messages.length > 0 && (
          <button
            onClick={() => setMessages([])}
            className="mt-2 flex items-center gap-1 text-xs text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200"
          >
            <Trash2 aria-hidden className="h-3 w-3" />
            Clear chat
          </button>
        )}
      </div>
    </div>
  );
});
