import { LabelChip } from '@/features/labels/components/LabelChip';
import { appliedLabelsOf, useLabelsStore } from '@/features/labels/store';

const MAX_VISIBLE_LABELS = 2;

export function RowLabels({ labelIds }: { labelIds: string[] }) {
  const labels = useLabelsStore((state) => state.labels);
  const applied = appliedLabelsOf(labels, labelIds);
  if (applied.length === 0) return null;

  const hidden = applied.length - MAX_VISIBLE_LABELS;

  return (
    <span className="ms-2 flex min-w-0 shrink-0 items-center gap-1 max-md:hidden">
      {applied.slice(0, MAX_VISIBLE_LABELS).map((label) => (
        <LabelChip key={label.id} name={label.name} className="max-w-28" />
      ))}
      {hidden > 0 && <LabelChip name={`+${hidden}`} />}
    </span>
  );
}
