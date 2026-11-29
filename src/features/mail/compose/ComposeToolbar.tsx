import type { RefObject } from 'react';
import { Loader2, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ImproveMenu } from '@/features/voice/components/ImproveMenu';
import { ReminderPicker } from '@/features/flow/components/ReminderPicker';
import { AttachButton } from '@/features/attachments/components/ComposeAttachments';
import { MAX_BODY_LENGTH } from './compose-schema';

const COUNTER_THRESHOLD = 0.9;

type ComposeToolbarProps = {
  showCc: boolean;
  showBcc: boolean;
  onToggleCc: () => void;
  onToggleBcc: () => void;
  bodyRef: RefObject<HTMLTextAreaElement | null>;
  body: string;
  onBodyChange: (body: string) => void;
  isSubmitting: boolean;
};

export function ComposeToolbar({ showCc, showBcc, onToggleCc, onToggleBcc, bodyRef, body, onBodyChange, isSubmitting }: ComposeToolbarProps) {
  const showCounter = body.length > MAX_BODY_LENGTH * COUNTER_THRESHOLD;

  return (
    <div className="flex flex-wrap items-center gap-1 border-t border-neutral-200 px-3 py-2 dark:border-neutral-800">
      <Button type="button" variant="ghost" size="sm" aria-pressed={showCc} onClick={onToggleCc}>
        Cc
      </Button>
      <Button type="button" variant="ghost" size="sm" aria-pressed={showBcc} onClick={onToggleBcc}>
        Bcc
      </Button>
      <AttachButton />
      <ImproveMenu bodyRef={bodyRef} body={body} setBody={onBodyChange} />
      {showCounter && (
        <span className={cn('ml-2 text-xs tabular-nums', body.length > MAX_BODY_LENGTH ? 'text-error-ink' : 'text-neutral-500')}>
          {body.length.toLocaleString()} / {MAX_BODY_LENGTH.toLocaleString()}
        </span>
      )}
      <ReminderPicker />
      <Button type="submit" disabled={isSubmitting} className="ml-auto" title="Ctrl+Enter">
        {isSubmitting ? <Loader2 className="animate-spin" /> : <Send />}
        Send
      </Button>
    </div>
  );
}
