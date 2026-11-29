import type { RefObject } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ImproveMenu } from '@/features/voice/components/ImproveMenu';
import { ReminderPicker } from '@/features/flow/components/ReminderPicker';
import { AttachButton } from '@/features/attachments/components/ComposeAttachments';
import { MAX_BODY_LENGTH } from './compose-schema';

const COUNTER_THRESHOLD = 0.9;

type ComposeToolbarProps = {
  bodyRef: RefObject<HTMLTextAreaElement | null>;
  body: string;
  onBodyChange: (body: string) => void;
  onDiscard: () => void;
  isSubmitting: boolean;
};

export function ComposeToolbar({ bodyRef, body, onBodyChange, onDiscard, isSubmitting }: ComposeToolbarProps) {
  const showCounter = body.length > MAX_BODY_LENGTH * COUNTER_THRESHOLD;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1 px-3 py-2 max-sm:sticky max-sm:top-0 max-sm:z-10 max-sm:order-first max-sm:bg-surface max-sm:border-b max-sm:border-neutral-200 max-sm:dark:border-neutral-800">
      <Button type="submit" disabled={isSubmitting} className="mr-2 rounded-full px-6" title="Send (Ctrl+Enter)">
        {isSubmitting && <Loader2 className="animate-spin" />}
        Send
      </Button>
      <AttachButton />
      <ImproveMenu bodyRef={bodyRef} body={body} setBody={onBodyChange} />
      <ReminderPicker />
      {showCounter && (
        <span className={cn('ml-2 text-xs tabular-nums', body.length > MAX_BODY_LENGTH ? 'text-error-ink' : 'text-neutral-600 dark:text-neutral-400')}>
          {body.length.toLocaleString()} / {MAX_BODY_LENGTH.toLocaleString()}
        </span>
      )}
      <Button type="button" variant="ghost" size="icon" className="ml-auto" onClick={onDiscard} aria-label="Discard draft" title="Discard draft">
        <Trash2 />
      </Button>
    </div>
  );
}
