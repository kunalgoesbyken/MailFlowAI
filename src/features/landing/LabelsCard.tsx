import { COLD_LABEL_NAME } from '@/features/cleanup/actions';
import { TRIAGE_CATEGORIES, labelNameFor } from '@/features/triage/categories';

const LABEL_NAMES = [...TRIAGE_CATEGORIES.map(labelNameFor), COLD_LABEL_NAME];

export function LabelsCard({ caption }: { caption: string }) {
  return (
    <div className="paper">
      <ul className="labels" aria-label={caption}>
        {LABEL_NAMES.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </div>
  );
}
