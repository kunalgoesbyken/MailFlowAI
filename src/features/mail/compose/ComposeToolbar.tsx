import type { RefObject } from 'react';
import { Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatCount } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Tooltip } from '@/components/ui/tooltip';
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
    <div className="flex shrink-0 flex-wrap items-center gap-1 px-3 py-2 max-sm:sticky max-sm:top-0 max-sm:z-10 max-sm:order-first max-sm:border-b max-sm:border-line max-sm:bg-surface">
      <Tooltip label="Send (Ctrl+Enter)">
        <Button type="submit" loading={isSubmitting} className="mr-2 px-6">
          Send
        </Button>
      </Tooltip>
      <AttachButton />
      <ImproveMenu bodyRef={bodyRef} body={body} setBody={onBodyChange} />
      <ReminderPicker />
      {showCounter && (
        <span className={cn('ml-2 text-xs tabular-nums', body.length > MAX_BODY_LENGTH ? 'text-error' : 'text-ink-muted')}>
          {formatCount(body.length)} / {formatCount(MAX_BODY_LENGTH)}
        </span>
      )}
      <IconButton type="button" icon={Trash2} label="Discard draft" className="ml-auto" onClick={onDiscard} />
    </div>
  );
}
