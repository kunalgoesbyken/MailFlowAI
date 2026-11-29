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
  totalLength: number;
  onBodyChange: (body: string) => void;
  onDiscard: () => void;
  isSubmitting: boolean;
};

export function ComposeToolbar({ bodyRef, body, totalLength, onBodyChange, onDiscard, isSubmitting }: ComposeToolbarProps) {
  const showCounter = totalLength > MAX_BODY_LENGTH * COUNTER_THRESHOLD;

  return (
    <div className="sticky z-10 flex shrink-0 flex-wrap items-center gap-1 bg-surface px-3 py-2 max-sm:top-0 max-sm:order-first max-sm:border-b max-sm:border-line sm:bottom-0">
      <Tooltip label="Send (Ctrl+Enter)">
        <Button type="submit" loading={isSubmitting} className="mr-2 px-6">
          Send
        </Button>
      </Tooltip>
      <AttachButton />
      <ImproveMenu bodyRef={bodyRef} body={body} setBody={onBodyChange} />
      <ReminderPicker />
      {showCounter && (
        <span className={cn('ml-2 text-xs tabular-nums', totalLength > MAX_BODY_LENGTH ? 'text-error' : 'text-ink-muted')}>
          {formatCount(totalLength)} / {formatCount(MAX_BODY_LENGTH)}
        </span>
      )}
      <IconButton type="button" icon={Trash2} label="Discard draft" className="ml-auto" onClick={onDiscard} />
    </div>
  );
}
