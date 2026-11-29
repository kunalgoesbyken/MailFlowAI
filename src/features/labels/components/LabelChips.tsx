import { toast } from 'sonner';
import type { Email } from '@/types/email';
import { changeLabels } from '@/features/bulk/ops';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { appliedLabelsOf, useLabelsStore } from '../store';
import { useEnsureLabels } from '../useEnsureLabels';
import { LabelChip } from './LabelChip';

export function LabelChips({ email }: { email: Email }) {
  const labels = useLabelsStore((state) => state.labels);
  const { multiLabel } = useProviderCapabilities();
  useEnsureLabels();

  const applied = appliedLabelsOf(labels, email.labels);
  if (applied.length === 0) return null;

  const remove = (labelId: string, name: string): void => {
    changeLabels([email], { add: [], remove: [labelId] })
      .then(() => toast.success(`Removed "${name}"`))
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : 'Could not remove the label'));
  };

  return (
    <ul aria-label="Labels on this message" className="flex max-h-16 min-w-0 flex-wrap items-center gap-1 overflow-y-auto">
      {applied.map((label) => (
        <li key={label.id} className="flex min-w-0">
          <LabelChip name={label.name} onRemove={multiLabel ? () => remove(label.id, label.name) : undefined} />
        </li>
      ))}
    </ul>
  );
}
