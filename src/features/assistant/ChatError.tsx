import { getGroqKey } from '@/lib/ai-client';
import { describeChatError } from './chat-errors';

type ChatErrorProps = {
  error: Error;
  onOpenSettings?: () => void;
};

export const ChatError = ({ error, onOpenSettings }: ChatErrorProps) => {
  const hasOwnKey = getGroqKey() !== null;
  const { text, suggestKey } = describeChatError(error.message, hasOwnKey);

  return (
    <div role="alert" className="space-y-1 text-xs text-error-ink">
      <p>{text}</p>
      {suggestKey && onOpenSettings && (
        <button onClick={onOpenSettings} className="underline">
          {hasOwnKey ? 'Update your Groq key' : 'Add your Groq key'}
        </button>
      )}
    </div>
  );
};
