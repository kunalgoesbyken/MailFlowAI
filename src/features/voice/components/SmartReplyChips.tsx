import { Loader2 } from 'lucide-react';
import type { Email } from '@/types/email';
import { useSmartReplies } from '../useSmartReplies';

type SmartReplyChipsProps = {
  thread: Email[] | null;
};

export function SmartReplyChips({ thread }: SmartReplyChipsProps) {
  const { replies, pick, isLoading, error } = useSmartReplies(thread);

  if (!isLoading && !error && replies.length === 0) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-neutral-200 px-4 py-2 dark:border-neutral-800">
      {isLoading && (
        <p className="flex items-center gap-2 text-xs text-neutral-500">
          <Loader2 className="h-3 w-3 animate-spin" />
          Suggesting replies
        </p>
      )}
      {error && <p className="text-xs text-neutral-500">{error}</p>}
      {replies.map((reply) => (
        <button
          key={reply}
          type="button"
          onClick={() => pick(reply)}
          className="rounded-full border border-neutral-200 px-3 py-1 text-xs hover:bg-neutral-100 dark:border-neutral-800 dark:hover:bg-neutral-800"
        >
          {reply}
        </button>
      ))}
    </div>
  );
}
