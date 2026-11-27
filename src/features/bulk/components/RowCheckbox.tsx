import type { KeyboardEvent, MouseEvent } from 'react';
import { useMultiSelect } from '../multi-select';

const ROW_KEYS = new Set(['Enter', ' ']);

const keepInside = (event: MouseEvent | KeyboardEvent): void => {
  if ('key' in event && !ROW_KEYS.has(event.key)) return;
  event.stopPropagation();
};

export function RowCheckbox({ emailId, subject }: { emailId: string; subject: string }) {
  const checked = useMultiSelect((state) => state.ids.has(emailId));
  const toggle = useMultiSelect((state) => state.toggle);

  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={() => toggle(emailId)}
      onClick={keepInside}
      onKeyDown={keepInside}
      aria-label={`Select ${subject || 'message'}`}
      className="h-4 w-4 shrink-0 cursor-pointer accent-neutral-800 dark:accent-neutral-200"
    />
  );
}
