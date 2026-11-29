import { COLD_LABEL_NAME } from '@/features/cleanup/actions';
import { TRIAGE_CATEGORIES, labelNameFor } from '@/features/triage/categories';
import { Reveal } from './Reveal';

const LABEL_NAMES = [...TRIAGE_CATEGORIES.map(labelNameFor), COLD_LABEL_NAME];
const COLUMNS = 2;

export function LabelList({ caption }: { caption: string }) {
  return (
    <ul className="labels" aria-label={caption}>
      {LABEL_NAMES.map((name, index) => (
        <Reveal as="li" order={index % COLUMNS} key={name}>
          {name}
        </Reveal>
      ))}
    </ul>
  );
}
