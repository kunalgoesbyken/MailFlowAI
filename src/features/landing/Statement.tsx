import { Reveal } from './Reveal';
import { statement } from './content';

export function Statement() {
  return (
    <section className="statement" aria-labelledby="statement-title">
      <div className="container statement__head">
        <Reveal as="h2" id="statement-title" className="statement__headline">
          {statement.headline}
        </Reveal>
      </div>
      <div className="band band--dark statement__wall">
        <div className="container statement__body">
          <div className="stack statement__text">
            <p className="statement__lead">{statement.body}</p>
            <a className="textlink" href={statement.link.href}>
              {statement.link.label}
            </a>
          </div>
          <dl className="facts">
            {statement.facts.map((fact, index) => (
              <Reveal className="facts__item" order={index} key={fact.term}>
                <dt>{fact.term}</dt>
                <dd>{fact.detail}</dd>
              </Reveal>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
