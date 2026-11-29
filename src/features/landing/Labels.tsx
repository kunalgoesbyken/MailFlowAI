import { COLD_LABEL_NAME } from '@/features/cleanup/actions';
import { TRIAGE_CATEGORIES, labelNameFor } from '@/features/triage/categories';
import { labels } from './content';

const LABEL_NAMES = [...TRIAGE_CATEGORIES.map(labelNameFor), COLD_LABEL_NAME];

export function Labels() {
  return (
    <section className="section section--wide" aria-labelledby="labels-title">
      <div className="container split">
        <div className="split__text">
          <h2 id="labels-title">{labels.title}</h2>
          <ul className="split__facts">
            {labels.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>
        <figure className="panel shot">
          <figcaption className="panel__bar">{labels.panel}</figcaption>
          <ol className="panel__list">
            {LABEL_NAMES.map((name) => (
              <li key={name}>
                <code className="panel__path">{name}</code>
              </li>
            ))}
          </ol>
        </figure>
      </div>
    </section>
  );
}
