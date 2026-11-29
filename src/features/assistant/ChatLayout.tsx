import { useState, useRef, useEffect, useCallback, type KeyboardEvent, type ReactNode } from 'react';
import { Send, Square, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { Textarea } from '@/components/ui/textarea';

const SUGGESTIONS = [
  'Show my unread emails',
  'Summarize the latest email',
  'Draft a reply to the open email',
  'Open the sent folder',
];

const UNSAFE_ELEMENTS = ['img', 'a'];

type ChatLayoutProps = {
  children: ReactNode;
  scrollKey: unknown;
  isEmpty: boolean;
  isBusy: boolean;
  isWorking: boolean;
  disabled: boolean;
  title?: string;
  error?: ReactNode;
  footer?: ReactNode;
  canClear: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  onClear: () => void;
};

export const MessageBubble = ({ role, text }: { role: 'user' | 'assistant'; text: string }) => (
  <div className={cn('flex', role === 'user' && 'justify-end')}>
    <div
      dir="auto"
      className={cn(
        'break-words text-sm',
        role === 'user'
          ? 'max-w-[90%] whitespace-pre-wrap rounded-2xl bg-chip px-3 py-2 text-ink'
          : 'w-full [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5'
      )}
    >
      {role === 'user' ? (
        text
      ) : (
        <ReactMarkdown disallowedElements={UNSAFE_ELEMENTS} unwrapDisallowed>
          {text}
        </ReactMarkdown>
      )}
    </div>
  </div>
);

export function ChatLayout({
  children,
  scrollKey,
  isEmpty,
  isBusy,
  isWorking,
  disabled,
  title,
  error,
  footer,
  canClear,
  onSend,
  onStop,
  onClear,
}: ChatLayoutProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [scrollKey]);

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isBusy || disabled) return;
      setInput('');
      onSend(trimmed);
    },
    [isBusy, disabled, onSend]
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div role="log" aria-live="polite" aria-label="Assistant conversation" className="flex-1 space-y-4 overflow-y-auto px-4 py-2">
        {isEmpty && (
          <div className="space-y-2">
            <p className="text-sm text-ink-muted">Ask me to find, open, draft or reply to email.</p>
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => send(suggestion)}
                disabled={disabled}
                title={title}
                className="block w-full rounded-lg border border-line px-3 py-2 text-left text-sm hover:bg-hover disabled:opacity-50 disabled:hover:bg-transparent"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {children}

        {isWorking && <p className="text-xs text-ink-muted">Thinking...</p>}
        {error}
        <div ref={endRef} />
      </div>

      <div className="p-3">
        {title && (
          <Notice variant="info" className="mb-2 rounded-lg px-3 py-1 text-xs">
            {title}
          </Notice>
        )}
        {footer}
        <div className="flex items-end gap-1 rounded-2xl border border-outline bg-surface py-1 pl-3 pr-1">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask the assistant"
            aria-label="Message the assistant"
            disabled={disabled}
            dir="auto"
            rows={2}
            className="min-h-0 resize-none border-0 bg-transparent px-0 pointer-coarse:text-base"
          />
          {isBusy ? (
            <IconButton icon={Square} label="Stop" onClick={onStop} />
          ) : (
            <IconButton icon={Send} label="Send" title={title} onClick={() => send(input)} disabled={!input.trim() || disabled} />
          )}
        </div>
        {canClear && (
          <Button variant="link" size="inline" onClick={onClear} className="mt-2 gap-1 text-xs text-ink-muted no-underline [&_svg]:size-3">
            <Trash2 aria-hidden />
            Clear chat
          </Button>
        )}
      </div>
    </div>
  );
}
