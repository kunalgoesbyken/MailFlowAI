import { useEffect } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import type { Email } from '@/types/email';
import { changeLabels } from '@/features/bulk/ops';
import { isEditableLabel, useLabelsStore } from '../store';

export function LabelChips({ email }: { email: Email }) {
  const labels = useLabelsStore((state) => state.labels);
  const load = useLabelsStore((state) => state.load);

  useEffect(() => {
    if (useLabelsStore.getState().status === 'idle') void load();
  }, [load]);

  const applied = labels.filter((label) => isEditableLabel(label) && email.labels.includes(label.id));
  if (applied.length === 0) return null;

  const remove = (labelId: string, name: string): void => {
    changeLabels([email], { add: [], remove: [labelId] })
      .then(() => toast.success(`Removed "${name}"`))
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : 'Could not remove the label'));
  };

  return (
    <ul aria-label="Labels on this message" className="mt-2 flex flex-wrap gap-1.5">
      {applied.map((label) => (
        <li
          key={label.id}
          className="flex items-center gap-1 rounded-full bg-neutral-100 py-0.5 pl-2.5 pr-1 text-xs text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
        >
          {label.name}
          <button
            type="button"
            onClick={() => remove(label.id, label.name)}
            aria-label={`Remove label ${label.name}`}
            className="rounded-full p-0.5 hover:bg-neutral-200 dark:hover:bg-neutral-700"
          >
            <X className="h-3 w-3" />
          </button>
        </li>
      ))}
    </ul>
  );
}
