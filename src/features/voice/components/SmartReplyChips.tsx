import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Spinner } from '@/components/ui/spinner';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { AiCost } from '@/features/assistant/AiCost';
import { useSmartReplies } from '../useSmartReplies';

type SmartReplyChipsProps = {
  thread: Email[] | null;
};

export function SmartReplyChips({ thread }: SmartReplyChipsProps) {
  const { replies, suggest, canSuggest, pick, isLoading, error } = useSmartReplies(thread);
  const aiGate = useCreditGate();

  if (!isLoading && !error && replies.length === 0 && !canSuggest) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line px-4 py-2">
      {canSuggest && !isLoading && (
        <Button type="button" variant="outline" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={() => void suggest()}>
          Suggest replies
          <AiCost />
        </Button>
      )}
      {isLoading && (
        <p className="flex items-center gap-2 text-xs text-ink-muted">
          <Spinner size="xs" />
          Suggesting replies
        </p>
      )}
      {error && <p className="text-xs text-ink-muted">{error}</p>}
      {replies.map((reply) => (
        <Chip key={reply} onClick={() => pick(reply)}>
          {reply}
        </Chip>
      ))}
    </div>
  );
}
