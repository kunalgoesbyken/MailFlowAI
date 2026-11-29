import type { CSSProperties } from 'react';
import { Demo } from './Demo';
import { LabelList } from './LabelList';
import { Reveal } from './Reveal';
import { features, type Feature } from './content';
import { stageWidth } from './shots';

const timelineName = (index: number): string => `--feature-${index}`;

function Visual({ feature }: { feature: Feature }) {
  const { visual } = feature;
  return visual.kind === 'labels' ? <LabelList caption={features.labelsCaption} /> : <Demo id={visual.demo} />;
}

export function Features() {
  const scope = features.items.map((_, index) => timelineName(index)).join(', ');
  return (
    <section className="section" id={features.id} aria-label={features.label}>
      <div className="container features" style={{ timelineScope: scope, '--stage-w': `${stageWidth('replies')}px` } as CSSProperties}>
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
