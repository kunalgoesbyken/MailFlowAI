import { Shot } from './Shot';
import type { Showcase as ShowcaseContent } from './content';

export function Showcase({ shot, title, paragraphs, flip }: ShowcaseContent) {
  const titleId = `${shot}-title`;
  return (
    <section className="section section--tight" aria-labelledby={titleId}>
      <div className={flip ? 'container showcase showcase--flip' : 'container showcase'}>
        <div className="stack">
          <h2 id={titleId}>{title}</h2>
          {paragraphs.map((paragraph) => (
            <p className="body-text" key={paragraph}>
              {paragraph}
            </p>
          ))}
        </div>
        <figure className="shot">
          <Shot name={shot} />
        </figure>
      </div>
    </section>
  );
}
