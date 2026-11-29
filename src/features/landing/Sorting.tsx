import { COLD_LABEL_NAME } from '@/features/cleanup/actions';
import { TRIAGE_CATEGORIES, labelNameFor } from '@/features/triage/categories';
import { sorting } from './content';

const LABEL_NAMES = [...TRIAGE_CATEGORIES.map(labelNameFor), COLD_LABEL_NAME];

export function Sorting() {
  return (
    <section className="section" id={sorting.id} aria-labelledby="sorting-title">
      <div className="container split">
        <div className="stack">
          <h2 id="sorting-title">{sorting.title}</h2>
          {sorting.paragraphs.map((paragraph) => (
            <p className="body-text" key={paragraph}>
              {paragraph}
            </p>
          ))}
        </div>
        <ul className="labels" aria-label={sorting.caption}>
          {LABEL_NAMES.map((name) => (
            <li key={name}>
              <code>{name}</code>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
