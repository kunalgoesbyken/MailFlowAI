import { LabelsCard } from './LabelsCard';
import { Reveal } from './Reveal';
import { Window } from './Window';
import { features, type Feature } from './content';

const timelineName = (index: number): string => `--feature-${index}`;

function Visual({ feature }: { feature: Feature }) {
  const { visual, tone } = feature;
  return (
    <div className={`visual visual--${tone}`}>
      {visual.kind === 'labels' ? <LabelsCard caption={visual.caption} /> : <Window name={visual.shot} />}
    </div>
  );
}

export function Features() {
  const scope = features.items.map((_, index) => timelineName(index)).join(', ');
  return (
    <section className="section" id={features.id} aria-label={features.label}>
      <div className="container features" style={{ timelineScope: scope }}>
        <nav className="rail" aria-label={features.label}>
          <ol>
            {features.items.map((feature, index) => (
              <li key={feature.id}>
                <a href={`#${feature.id}`}>{feature.rail}</a>
                <span className="rail__fill" style={{ animationTimeline: timelineName(index) }} aria-hidden="true" />
              </li>
            ))}
          </ol>
        </nav>
        <div className="features__steps">
          {features.items.map((feature, index) => (
            <article className="feature" id={feature.id} key={feature.id} style={{ viewTimelineName: timelineName(index) }} aria-labelledby={`${feature.id}-title`}>
              <Reveal className="stack">
                <h2 id={`${feature.id}-title`}>{feature.title}</h2>
                {feature.paragraphs.map((paragraph) => (
                  <p className="body-text" key={paragraph}>
                    {paragraph}
                  </p>
                ))}
              </Reveal>
              <Visual feature={feature} />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
