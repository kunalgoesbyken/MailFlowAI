import type { KeyboardEvent, MouseEvent } from 'react';
import { Check } from 'lucide-react';
import type { EmailAddress } from '@/types/email';
import { Checkbox } from '@/components/ui/checkbox';
import { SenderAvatar } from '@/features/mail/avatar/SenderAvatar';
import { useMultiSelect } from '../multi-select';

const ROW_KEYS = new Set(['Enter', ' ']);

const keepInside = (event: MouseEvent | KeyboardEvent): void => {
  if ('key' in event && !ROW_KEYS.has(event.key)) return;
  event.stopPropagation();
};

const isShiftClick = (event: Event): boolean => event instanceof MouseEvent && event.shiftKey;

type RowCheckboxProps = {
  emailId: string;
  subject: string;
  sender: EmailAddress;
};

export function RowCheckbox({ emailId, subject, sender }: RowCheckboxProps) {
  const checked = useMultiSelect((state) => state.ids.has(emailId));
  const toggle = useMultiSelect((state) => state.toggle);

  return (
    <span className="relative z-10 flex shrink-0 items-center justify-center max-md:size-11">
      <Checkbox
        checked={checked}
        onChange={(event) => toggle(emailId, isShiftClick(event.nativeEvent))}
        onClick={keepInside}
        onKeyDown={keepInside}
        aria-label={`Select ${subject || 'message'}`}
        className="peer max-md:absolute max-md:size-11 max-md:opacity-0"
      />
      <SenderAvatar sender={sender} className="pointer-events-none md:hidden peer-checked:hidden" />
      <span
        aria-hidden
        className="pointer-events-none hidden size-10 items-center justify-center rounded-full bg-accent-600 text-on-accent peer-checked:max-md:flex"
      >
        <Check className="size-5" />
      </span>
    </span>
  );
}
